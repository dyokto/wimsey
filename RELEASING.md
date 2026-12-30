# Releasing

## Cadence

Cut a release at least every six weeks, even if it contains nothing but `deps:` and `ci:` commits. Do not hold one for a feature.

## Versioning

The project is pre-1.0, so [SemVer](https://semver.org/) reads as: breaking changes bump the **minor**, everything else bumps the **patch**.

Determine the bump from the [Conventional Commits](https://www.conventionalcommits.org/) since the last tag (`fix:` is a patch, `feat:` is a minor, `!` is breaking), with one rule that is easy to miss:

> A dependency bump is a breaking change if that dependency's types are part of our public API.

That is why 0.2.0 was a minor release: `wimsey-wit`, `wimsey-wpt` and `wimsey-httpsig` re-exported the key types of `ed25519-dalek`, which went from 2.2 to 3.0. The key types now come from `wimsey-jose`, which wraps `ed25519-dalek` and `p256` without exposing their types. Third-party types that are still public are in the error enums: `base64::DecodeError` and `serde_json::Error` in `wimsey-wit` and `wimsey-wpt`, and `rcgen::Error` in `wimsey-mtls`.

## Cutting a release

1. Take stock of what has landed:

   ```bash
   git log --oneline "$(git describe --tags --abbrev=0)"..HEAD
   ```

2. Decide the version per the rules above.

3. Update `[workspace.package] version` in the root `Cargo.toml`. Every crate inherits it with `version.workspace = true`, but the `wimsey-*` entries under `[workspace.dependencies]` pin a `version` too, and those must move in step.

   Keep every internal dependency in that table. A sibling pinned inline, as `{ path = "../mtls", version = "0.2.0" }`, is easy to miss and only surfaces as a publish failure.

4. Add the section to `CHANGELOG.md` and update the link definitions at the bottom. Say what changed for a caller; if nothing observable changed, say that explicitly and say what drove the bump.

5. Refresh `Cargo.lock` and verify:

   ```bash
   cargo check --workspace
   cargo fmt --all -- --check
   cargo clippy --workspace --all-targets -- -D warnings
   cargo test --workspace --all-targets
   cargo test --workspace --doc
   cargo run -q -p wimsey-conformance -- run --dir conformance
   ```

6. Open a `chore(release): X.Y.Z` PR, let CI pass, merge it.

7. Tag the merge commit and push the tag:

   ```bash
   git checkout main && git pull --ff-only
   git tag -a vX.Y.Z -m "wimsey X.Y.Z"
   git push origin vX.Y.Z
   ```

Pushing the tag starts the automated part, including the crates.io publish.

## What the tag triggers

`.github/workflows/release.yml` runs on any `v*` tag:

| Stage | What it does |
| --- | --- |
| `guard` | Refuses to go further unless the tag, `[workspace.package] version` and a `## [X.Y.Z]` section in `CHANGELOG.md` all agree |
| `build` | Builds `wimsey` natively for four targets: x86-64 and arm64 Linux, x86-64 and Apple-silicon macOS |
| `publish` | SPDX SBOM, `SHA256SUMS`, a cosign keyless Sigstore bundle for every asset, SLSA build provenance for the tarballs, then creates the release and uploads it all |
| `crates-io` | Publishes the workspace to crates.io, only if `publish` succeeded |
| `homebrew` | Writes the formula to `kanywst/homebrew-tap` with the checksums of the published archives, only if `publish` succeeded; needs the `HOMEBREW_TAP_GITHUB_TOKEN` secret |

Without the guard, a `v0.3.0` tag on a tree that still says `0.2.0` would silently produce binaries that report the wrong version.

The workflow also takes a `workflow_dispatch` with a tag input, for retrying a release whose `publish` stage failed partway or attaching artifacts to an older tag. Every step is idempotent: assets are uploaded with `--clobber` and the verification notes are rewritten, so a re-run replaces rather than duplicates:

```bash
gh workflow run release.yml -f tag=vX.Y.Z
```

**The Sigstore identity follows the ref the workflow ran from, not the tag it built.** A tag push signs as `…/release.yml@refs/tags/vX.Y.Z`; a dispatch from `main` signs as `…/release.yml@refs/heads/main`. A dispatched re-run replaces tag-signed assets with main-signed ones, so the workflow rewrites the verification section of the release notes on every run with the identity that applies. A tag push is the better provenance; use a dispatch only for repair.

Signing is keyless, so there is no release key. The Sigstore certificate binds each signature to this repository's release workflow at the ref described above. Each asset gets a `<name>.sigstore.json` bundle holding its signature and certificate together, as cosign v4 expects; the separate `--output-signature`/`--output-certificate` pair is deprecated and silently ignored. The release notes carry the matching `cosign verify-blob` command.

### Releases signed before the move

The repository moved from `kanywst/wimsey` to `dyokto/wimsey` after v0.10.1. The Sigstore identity and the build provenance name the repository the workflow ran in, so the two sets of releases verify differently:

| Releases | cosign `--certificate-identity` | `gh attestation verify` |
| --- | --- | --- |
| up to and including v0.10.1 | `https://github.com/kanywst/wimsey/.github/workflows/release.yml@refs/tags/<tag>` | `--owner kanywst --signer-repo kanywst/wimsey` |
| after v0.10.1 | `https://github.com/dyokto/wimsey/.github/workflows/release.yml@refs/tags/<tag>` | `--repo dyokto/wimsey` |

The release notes of each version already name the identity it was signed under. GitHub redirects the old download URLs, but it does not rewrite the certificates, so an old asset checked against the new identity fails to verify.

## What is deliberately not automated

Version bumping and the changelog are manual. The candidates for automating them are [release-please](https://github.com/googleapis/release-please) and [release-plz](https://release-plz.dev/), and both are a poor fit for now:

- This workspace sets the version once in `[workspace.package]` and inherits it everywhere with `version.workspace = true`. release-please's `cargo-workspace` plugin is built around per-crate `version` fields, and neither tool has been tried against the inherited version here.
- The manual work is the version entries in the root `Cargo.toml` and a changelog section per release. The automation would need more configuration than the work it replaces.

Before adopting one, try it on a branch and check what it does to the root manifest.

## Publishing to crates.io

The `crates-io` job in `release.yml` runs after the signed release succeeds, because a crates.io version can be yanked but never deleted, and the name is taken forever.

It runs one command:

```bash
cargo publish --workspace --locked
```

`--workspace` walks the crates in dependency order and waits for each to land on the index before the next resolves it. Cargo skips the crates marked `publish = false`:

| Crate | Why it is not published |
| --- | --- |
| `wimsey-conformance` | A harness, not a library |
| `wimsey-demo` | A demo, not a library |
| `wimsey-issuer` | Performs no workload attestation and issues a WIT to anyone who asks, so it should not be one `cargo install` away for someone who has not read the warning |

Three things have to be set up once:

- A verified email address on the crates.io account, at <https://crates.io/settings/profile>. Until the confirmation link has been followed, every publish is refused with `400 A verified email address is required`.
- `CARGO_REGISTRY_TOKEN` as a repository secret, from <https://crates.io/settings/tokens>, with **both** `publish-new` and `publish-update`. `publish-new` creates a crate and `publish-update` adds a version to one that exists, and one workspace release can need both: the run that introduced `wimsey-jose` also shipped new versions of six existing crates.

  A `publish-new`-only token works for the first release, when every crate is new, and then fails on the next one with `403 this token does not have the required permissions`. That leaves the release half-done: the GitHub release exists and crates.io has nothing.

  Also scope the token to the `wimsey-*` crates. That limits which crates it can touch and does not replace the two permissions.
- A `crates-io` environment with a required reviewer, under Settings → Environments. The job names that environment, so with the rule a person has to approve the publish. Without the rule the job runs unattended.

crates.io rate-limits the creation of new crates, so a release that adds several can stop partway with a `429`. The job therefore asks the index which versions already exist and passes those crates to `--exclude`, because `cargo publish --workspace` will otherwise try to re-upload what it already sent and fail on the first one.

So an interrupted release is finished by re-running the job, once the retry time in the `429` has passed:

```bash
gh run rerun <run-id> -R dyokto/wimsey --failed
```

If the fix belongs in the workflow itself, dispatch instead. That runs the workflow from the default branch against the tag's tree, so the tag does not have to be moved:

```bash
gh workflow run release.yml -f tag=vX.Y.Z
```

Before releasing, check the package contents:

```bash
cargo package -p wimsey-identifier --list   # README.md and LICENSE must be present
```

`readme` has to be set per crate, and `LICENSE` has to sit inside each crate directory, because a copy at the workspace root is outside every package.
