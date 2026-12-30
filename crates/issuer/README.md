# wimsey-issuer

> **Experimental.** This issuer performs **no workload attestation** and will
> issue a WIT to anyone who asks. It binds `127.0.0.1` by default and logs a
> warning when it uses an ephemeral key. Do not expose it to untrusted callers.

A small axum service that issues Workload Identity Tokens: `POST /wit`,
`GET /jwks`, `GET /healthz`.

```bash
cargo run -p wimsey-issuer
```

It exists to exercise the protocol end to end. If you need attestation, key
management and rotation, use a workload identity platform such as SPIRE.

Part of [`wimsey`](https://github.com/dyokto/wimsey), a vendor-neutral reference
implementation of the IETF [WIMSE](https://datatracker.ietf.org/wg/wimse/about/)
workload-identity drafts, in Rust.

> **Pre-alpha.** The specs are Internet-Drafts, not RFCs. This crate pins one
> revision; see [`SPEC-MAP.md`](https://github.com/dyokto/wimsey/blob/main/SPEC-MAP.md)
> for the pin and for the requirements it does not yet meet.

The binary signs with Ed25519 (RFC 8032). Cross-implementation test vectors live in
[`conformance/`](https://github.com/dyokto/wimsey/tree/main/conformance).

Licensed under Apache-2.0.
