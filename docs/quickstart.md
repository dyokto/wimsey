# Quick start

Issue a Workload Identity Token (WIT) with the `wimsey` CLI, bind a Workload Proof Token (WPT) to it, and watch a verifier refuse the proof at the wrong audience, after it expires and under the wrong issuer key, then accept it at the right one. Everything runs locally: no issuer service, no network, no account.

## Install

<!-- tabs -->

### Homebrew

macOS (arm64, x86_64) and Linux (arm64, x86_64), from the prebuilt release binaries:

```sh
brew install kanywst/tap/wimsey
```

### Release binary

Pick the archive for your platform from the [releases page](https://github.com/dyokto/wimsey/releases): `aarch64-apple-darwin`, `x86_64-apple-darwin`, `aarch64-unknown-linux-gnu` or `x86_64-unknown-linux-gnu`.

```sh
gh release download -R dyokto/wimsey -p 'wimsey-*-x86_64-unknown-linux-gnu.tar.gz'
tar xzf wimsey-*-x86_64-unknown-linux-gnu.tar.gz
sudo install wimsey-*-x86_64-unknown-linux-gnu/wimsey /usr/local/bin/
```

### Cargo

The CLI is published to crates.io as [`wimsey-cli`](https://crates.io/crates/wimsey-cli). Needs Rust 1.85 or later.

```sh
cargo install wimsey-cli --locked
```

### From source

```sh
git clone https://github.com/dyokto/wimsey
cd wimsey
cargo install --path crates/cli --locked
```

<!-- /tabs -->

Check it is on your `PATH`:

```console
$ wimsey --version
wimsey 0.10.1
```

The libraries (`wimsey-wit`, `wimsey-wpt`, `wimsey-httpsig`, `wimsey-mtls`, `wimsey-identifier`, `wimsey-jose`) are on crates.io too, if you would rather call them from Rust than from the CLI.

## Keys

An issuer key signs the WIT. The workload's proof-of-possession key goes into the WIT's `cnf` claim and signs every WPT. Both are Ed25519 JWKs here; `--alg ES256` gives P-256 keys and the rest of the page works the same.

`--seed` makes the keys, and so every token below, the same on every run. It is for testing only: a seed on the command line is visible to other processes. Leave it out for real keys.

```console
$ mkdir -p wimsey-quickstart
$ cd wimsey-quickstart
$ wimsey key generate --seed AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8 --out issuer.jwk
$ wimsey key generate --seed ICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8 --out pop.jwk
$ wimsey key public --in issuer.jwk --out issuer.pub.jwk
$ cat issuer.pub.jwk
{
  "alg": "Ed25519",
  "kty": "OKP",
  "crv": "Ed25519",
  "x": "A6EHv_POEL4dcN0Y50vAmWfk1jCbpQ1fHdyGZBJVMbg"
}
```

A verifier needs only `issuer.pub.jwk`. The private keys are written with mode `0600`.

## Issue a WIT

The WIT names the workload (`sub`) and carries the public half of `pop.jwk`. `--now` pins the clock to 2026-01-01T00:00:00Z and `--jti` fixes the token id, again only so the output is reproducible.

```console
$ wimsey wit issue --issuer-key issuer.jwk --cnf-key pop.jwk \
    --sub spiffe://example.org/api --iss https://issuer.example \
    --jti wit-1 --now 1767225600 > wit.txt
$ wimsey wit verify --issuer-jwk issuer.pub.jwk --token-file wit.txt \
    --expected-iss https://issuer.example --now 1767225660
{
  "claims": {
    "cnf": {
      "jwk": {
        "alg": "Ed25519",
        "crv": "Ed25519",
        "kty": "OKP",
        "x": "Kay64UG8yvCyLhqU000LxzYeUm0L_hLIl5S8kyKWbdc"
      }
    },
    "exp": 1767229200,
    "iat": 1767225600,
    "iss": "https://issuer.example",
    "jti": "wit-1",
    "sub": "spiffe://example.org/api"
  },
  "kid": null
}
```

A peer should accept the WIT only together with a proof signed by the key in `cnf`, so a copied WIT on its own gets nobody in.

## A proof presented at the wrong audience

The workload signs a WPT for `https://service.example/transfer`. The WPT carries the audience in `aud` and a hash of the WIT in `wth`, and lives for 120 seconds by default. Presented to `https://service.example/admin`, it is refused:

<!-- test: exit=1 -->
```console
$ wimsey wpt new --pop-key pop.jwk --wit "$(cat wit.txt)" \
    --aud https://service.example/transfer --jti wpt-1 --now 1767225660 > wpt.txt
$ wimsey wpt verify --issuer-jwk issuer.pub.jwk --wit "$(cat wit.txt)" \
    --aud https://service.example/admin --proof "$(cat wpt.txt)" --now 1767225660
error: audience mismatch
```

`wpt verify` first verifies the WIT with the issuer key, then checks the proof against the key in the verified WIT's `cnf`. Any failure exits `1` and prints why.

## The same proof at its audience

```console
$ wimsey wpt verify --issuer-jwk issuer.pub.jwk --wit "$(cat wit.txt)" \
    --aud https://service.example/transfer --proof "$(cat wpt.txt)" --now 1767225660
{
  "sub": "spiffe://example.org/api",
  "wpt": {
    "aud": "https://service.example/transfer",
    "exp": 1767225780,
    "jti": "wpt-1",
    "wth": "q_JJS0uAfpAoaW9ZNCOnOFMxIpCUzJ5Lv9BANGtwbVM"
  }
}
```

The exit status is `0`, and the output names the workload the verified WIT vouches for.

## Two more refusals

The same proof four minutes later, after its `exp`:

<!-- test: exit=1 -->
```console
$ wimsey wpt verify --issuer-jwk issuer.pub.jwk --wit "$(cat wit.txt)" \
    --aud https://service.example/transfer --proof "$(cat wpt.txt)" --now 1767225900
error: proof has expired
```

And checked against a key that did not sign the WIT, here the workload's own:

<!-- test: exit=1 -->
```console
$ wimsey wpt verify --issuer-jwk pop.jwk --wit "$(cat wit.txt)" \
    --aud https://service.example/transfer --proof "$(cat wpt.txt)" --now 1767225660
error: signature verification failed
```

The [conformance vectors](../conformance/README.md) record these and the other rejections with a language-neutral reason code each, so another implementation can check that it refuses for the same reason.

## Verify a release

Each release has a `SHA256SUMS` file and a Sigstore bundle per asset, signed keylessly with cosign, an SPDX SBOM, and SLSA build provenance for the archives. Start with `SHA256SUMS`, then let it vouch for the archive.

v0.10.1 and earlier were built before the repository moved from `kanywst/wimsey`, so they are signed under that identity. Releases after v0.10.1 are signed as `https://github.com/dyokto/wimsey/.github/workflows/release.yml@refs/tags/<tag>`; see [RELEASING.md](../RELEASING.md#releases-signed-before-the-move).

<!-- test: skip -->
```console
$ gh release download v0.10.1 -R dyokto/wimsey \
    -p SHA256SUMS -p SHA256SUMS.sigstore.json -p 'wimsey-v0.10.1-aarch64-apple-darwin.tar.gz'
$ cosign verify-blob SHA256SUMS \
    --bundle SHA256SUMS.sigstore.json \
    --certificate-identity "https://github.com/kanywst/wimsey/.github/workflows/release.yml@refs/tags/v0.10.1" \
    --certificate-oidc-issuer https://token.actions.githubusercontent.com
Verified OK
$ sha256sum --check --ignore-missing SHA256SUMS
./wimsey-v0.10.1-aarch64-apple-darwin.tar.gz: OK
$ gh attestation verify wimsey-v0.10.1-aarch64-apple-darwin.tar.gz \
    --owner kanywst --signer-repo kanywst/wimsey
```

For v0.10.1, `gh attestation verify` with `--repo kanywst/wimsey` or `--repo dyokto/wimsey` returns `HTTP 404`; `--owner kanywst` finds the provenance.

## Next

- [Overview](../README.md#quick-start): the same WIT carried in an RFC 9421 HTTP signature or an mTLS client certificate (WIC), and the end-to-end demo
- [Spec map](../SPEC-MAP.md): the draft revision each crate pins, and where the code departs from it
- [Conformance vectors](../conformance/README.md): the vector format and every rejection code
- [Implementation status](implementation-status.md): the RFC 7942 entries for the WIMSE drafts
