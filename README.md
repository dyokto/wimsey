<!-- site:skip -->
<img src="https://raw.githubusercontent.com/dyokto/.github/main/assets/projects/wimsey.png" alt="wimsey" width="150" align="right">
<!-- /site:skip -->

# wimsey

[![ci](https://github.com/dyokto/wimsey/actions/workflows/ci.yml/badge.svg)](https://github.com/dyokto/wimsey/actions/workflows/ci.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/dyokto/wimsey/badge)](https://scorecard.dev/viewer/?uri=github.com/dyokto/wimsey)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

wimsey is a reference implementation, in Rust, of the IETF [WIMSE](https://datatracker.ietf.org/wg/wimse/about/) drafts, which define how workloads prove their identity to each other. It comes with a library crate per draft, a command-line tool, and [conformance vectors](conformance/README.md) for testing other implementations.

It is listed in the Implementation Status sections of [draft-ietf-wimse-workload-creds-03](https://datatracker.ietf.org/doc/html/draft-ietf-wimse-workload-creds-03#section-8) and [draft-ietf-wimse-http-signature-09](https://datatracker.ietf.org/doc/html/draft-ietf-wimse-http-signature-09#section-4).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="demo/demo-dark.gif">
  <img alt="wimsey-demo run end to end: service A gets a WIT and signs a request to service B; a middlebox that only adds a header is accepted, the same middlebox rewriting the path to /admin or swapping the body is rejected; the same identity then verifies as a WPT, where a replayed proof and a bearer token are refused, and over mTLS as a WIC, where an unrelated CA is refused" src="demo/demo-light.gif" width="800">
</picture>

> [!IMPORTANT]
> wimsey is pre-alpha and not production-ready. The specs are Internet-Drafts, not RFCs. [SPEC-MAP.md](SPEC-MAP.md) pins the revisions and lists [where the code does not meet them](SPEC-MAP.md#known-divergences).

## Quick start

The [quick start](docs/quickstart.md) goes from install to one refused and one accepted proof, offline. Docs site: <https://dyokto.github.io/wimsey/>.

To run the demo:

```bash
cargo run -p wimsey-demo
```

It issues a WIT, signs a request, sends it through a middlebox that adds a header, and verifies it at the far end. Then the same middlebox reroutes the request and is refused.

With the CLI (`brew install kanywst/tap/wimsey` or `cargo install wimsey-cli --locked`):

```bash
# An issuer key and a workload proof-of-possession key.
wimsey key generate --out issuer.jwk
wimsey key generate --out pop.jwk

# Issue a WIT for a workload, then verify it.
wimsey wit issue --issuer-key issuer.jwk --cnf-key pop.jwk \
  --sub spiffe://example.org/api --iss https://issuer.example > wit.txt
wimsey wit verify --issuer-jwk issuer.jwk --token-file wit.txt

# Prove possession with a WPT, then verify the WIT and proof together.
wimsey wpt new --pop-key pop.jwk --wit "$(cat wit.txt)" \
  --aud https://service.example/transfer > wpt.txt
wimsey wpt verify --issuer-jwk issuer.jwk --wit "$(cat wit.txt)" \
  --aud https://service.example/transfer --proof "$(cat wpt.txt)"
```

The same WIT can instead be carried in an RFC 9421 HTTP signature, where the audience is a signature parameter rather than a claim:

```bash
wimsey httpsig sign --pop-key pop.jwk --authority service.example \
  --path /transfer --wit "$(cat wit.txt)" \
  --aud https://service.example/transfer
```

Or in an mTLS client certificate. The CA never sees the workload's private key:

```bash
wimsey key generate --alg ES256 --out ca.jwk
wimsey wic issue --ca-key ca.jwk --key pop.jwk \
  --sub spiffe://example.org/api --ca-out ca.pem --out wic.pem
wimsey wic verify --cert wic.pem --ca ca.pem
```

Keys are Ed25519 by default; pass `--alg ES256` to `key generate` for P-256. `cargo run -p wimsey-issuer` starts an [experimental HTTP issuer](crates/issuer/README.md), which does no attestation and issues a WIT to anyone who asks.

## wimsey and SPIRE

If you run workload identity in production, use SPIRE. It attests workloads, manages a CA and delivers credentials at runtime; wimsey is not a platform like that. Use wimsey if you are implementing the WIMSE drafts or want to test an implementation of them. For each negative case, the conformance vectors name the reason it must be rejected, so rejecting it for another reason is also a failure.

wimsey accepts `spiffe://` identifiers as well as `wimse://`, and its WIC has the shape of an X.509-SVID.

## How it works

A workload gets a signed Workload Identity Token (WIT) from an issuer, then proves possession of its key whenever it calls a peer.

```mermaid
flowchart LR
    W[Workload] -- "1 - identifier + PoP key" --> ISS[wimsey-issuer]
    ISS -- "2 - WIT, signed by the issuer" --> W
    W -- "3 - WIT + proof of possession" --> P[Peer service]
    P -- "4 - verify the WIT, then the proof" --> P
```

The proof of possession is one of:

- a Workload Proof Token (WPT), a DPoP-style JWT bound to the WIT
- an RFC 9421 HTTP Message Signature over the request that carries the WIT
- mutual TLS with a Workload Identity Certificate (WIC)

## Components

| Crate | Role | Spec |
| --- | --- | --- |
| `wimsey-identifier` | Workload identifier URI (`spiffe` and `wimse`) | `draft-ietf-wimse-identifier` |
| `wimsey-jose` | JOSE keys and signatures: `Ed25519` and `ES256` | RFC 7518, RFC 8037, RFC 9864 |
| `wimsey-wit` | Workload Identity Token (WIT / WIC) | `draft-ietf-wimse-workload-creds` |
| `wimsey-wpt` | Workload Proof Token | `draft-ietf-wimse-wpt` |
| `wimsey-httpsig` | HTTP Message Signatures binding | `draft-ietf-wimse-http-signature` |
| `wimsey-mtls` | mTLS binding (WIC) | `draft-ietf-wimse-mutual-tls` |
| `wimsey-cli` | The `wimsey` command-line tool | none |
| `wimsey-demo` | End-to-end demo: two services and a middlebox | none |
| `wimsey-issuer` | Experimental HTTP issuer | none |

## Draft versions covered

The [conformance vectors](conformance/README.md) cover these revisions:

| Suite | Draft |
| --- | --- |
| `identifier` | `draft-ietf-wimse-identifier-04` |
| `wit` | `draft-ietf-wimse-workload-creds-03` |
| `wpt` | `draft-ietf-wimse-wpt-02` |
| `httpsig` | `draft-ietf-wimse-http-signature-09` |
| `mtls` | `draft-ietf-wimse-mutual-tls-03` |

## Documentation

- [Quick start](docs/quickstart.md): install, then issue a WIT and see its proof refused and accepted.
- [Roadmap](ROADMAP.md)
- [Spec map](SPEC-MAP.md): the pinned IETF draft revisions per crate.
- [CNCF Sandbox readiness](docs/cncf-sandbox.md): criteria checklist and draft application.
- [Conformance vectors](conformance/README.md): the cross-implementation vector format.
- [Implementation status](docs/implementation-status.md): the RFC 7942 entries for the WIMSE drafts.
- [Fuzzing](fuzz/README.md): the parser fuzz targets and how to run them.
- [Releasing](RELEASING.md): cadence, versioning, and how to verify a release's signatures and SBOM.
- [Changelog](CHANGELOG.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md); commits need a DCO sign-off. [GOVERNANCE.md](GOVERNANCE.md), [MAINTAINERS.md](MAINTAINERS.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) cover the rest. If you use wimsey, add yourself to [ADOPTERS.md](ADOPTERS.md).

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
