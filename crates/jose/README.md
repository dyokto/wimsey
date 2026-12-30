# wimsey-jose

The signing keys, verifying keys and JWKs shared by the WIT, WPT and
HTTP-signature crates of `wimsey`.

Two signature schemes are supported. Ed25519 is what this workspace prefers,
under its fully-specified identifier `Ed25519` (RFC 9864); the deprecated
`EdDSA` is still accepted, and a key remembers which of the two it was
published under. `ES256` is here because Section 5.1 of
`draft-ietf-wimse-workload-creds` requires it of general-purpose
implementations.

```rust
use wimsey_jose::{Algorithm, Jwk, SigningKey};

let key = SigningKey::from_p256_scalar(&[7u8; 32])?;
assert_eq!(key.algorithm(), Algorithm::Es256);

let jwk = Jwk::from_verifying_key(&key.verifying_key());
assert_eq!(jwk.to_verifying_key()?, key.verifying_key());
# Ok::<(), wimsey_jose::JoseError>(())
```

## Both algorithms are deterministic

Ed25519 is deterministic by construction. ECDSA normally draws a random nonce;
here the nonce is derived from the key and the message per RFC 6979. Signing the
same input twice produces the same bytes under either algorithm, so the
conformance vectors can record signatures.

## `alg` decides, the key type follows

`Jwk::to_verifying_key` dispatches on the `alg` member and then requires `kty`
and `crv` to agree with it. Reading the key type first and treating `alg` as a
hint would let a token name one algorithm and be verified under another.

The algorithms a proof of possession may never use (`none`, symmetric and
encryption algorithms) are rejected with a different error from an algorithm that
is not implemented here.

Part of [`wimsey`](https://github.com/dyokto/wimsey), a vendor-neutral reference
implementation of the IETF
[WIMSE](https://datatracker.ietf.org/wg/wimse/about/) workload-identity drafts,
in Rust.

> **Pre-alpha.** The specs are Internet-Drafts, not RFCs.

Licensed under Apache-2.0.
