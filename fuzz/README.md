# Fuzzing

WIMSE credentials are parsed before anything has been authenticated: a WIT is three base64url segments and two JSON documents, a `Signature-Input` is a hand-parsed structured field, a WIC is DER. A panic in that code is a denial of service open to anyone who can reach the port.

The targets run under [cargo-fuzz](https://rust-fuzz.github.io/book/cargo-fuzz.html), which needs a nightly toolchain for libFuzzer's instrumentation; the rest of the workspace stays on stable.

## Targets

| Target | What it feeds |
| --- | --- |
| `identifier_parse` | `WorkloadIdentifier::parse`, then every accessor, since they slice the stored string by offsets the parser computed |
| `jwk_parse` | A JWK, then the public key it decodes to |
| `wit_verify` | A compact JWS as a WIT: base64url segments, a JOSE header, a claim set |
| `wpt_verify` | A proof, plus the WIT string it is bound to, plus the audience |
| `wpt_scheme` | An `Authorization` field value as `WPT` credentials, and a request's worth of such fields |
| `httpsig_verify` | `Signature-Input` and `Signature`, plus a header name and value that reach the signature base |
| `wic_parse` | DER X.509, both as a presented certificate and as the trust anchor it is checked against |

Nothing is expected to verify. The targets check that every rejection is a returned error rather than a panic, an overflow or a hang.

`jwk_parse` also asserts that a key it decodes survives being re-encoded and decoded again.

`identifier_parse` asserts round-trip properties on whatever it accepts: the input is returned unmodified, the origin is a prefix, the origin and path partition the identifier, and re-parsing gives the same result. Whole-URI comparison depends on the last one.

## Running them

```bash
cargo install cargo-fuzz
rustup toolchain install nightly

# Seed each corpus from the conformance vectors first. Skipping this makes the
# fuzzer rediscover "three base64url segments separated by dots" from random
# bytes, which wastes most of a short run.
./fuzz/seed-corpus.sh

cargo +nightly fuzz run httpsig_verify
```

If the latest nightly fails to build a dependency, use the nightly pinned in `.github/workflows/ci.yml`.

It runs until it finds something or you stop it. To bound it:

```bash
cargo +nightly fuzz run httpsig_verify -- -max_total_time=600
```

A crash is written to `fuzz/artifacts/<target>/` and replays with:

```bash
cargo +nightly fuzz run httpsig_verify fuzz/artifacts/httpsig_verify/crash-<hash>
```

## The corpus comes from the conformance vectors

`seed-corpus.sh` extracts seeds from `conformance/` so it can be regenerated. The negative cases are useful seeds, because they are well-formed enough to reach deep into a parser before being refused.

Corpora and crash artifacts are not committed; `.gitignore` covers both.

## What CI does, and does not

CI runs each target for 30 seconds against the seeded corpus. That catches a parser that panics on something the vectors already cover. Finding new bugs needs runs of several hours with the commands above. If a longer local run finds a crash, add the input to the conformance vectors as a negative case, so that the suite covers it in every implementation.
