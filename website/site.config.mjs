// Project-specific settings for the docs site. The rest of website/ is the shared
// template from dyokto/.github docs-site/; see site.config.example.mjs there.
export default {
  owner: 'dyokto',
  name: 'wimsey',
  license: 'Apache-2.0',
  css: './src/styles/site.css',
  description:
    'A reference implementation of the IETF WIMSE workload identity drafts in Rust: WIT, WPT, HTTP signatures and mTLS, with conformance vectors.',
  tagline: ['The WIMSE drafts,', 'as running code.'],
  pitch:
    'wimsey issues and verifies Workload Identity Tokens, binds them to a request with a Workload Proof Token, an RFC 9421 HTTP signature or an mTLS client certificate, and records cross-implementation conformance vectors with the reason each negative case must be rejected. Each crate pins one Internet-Draft revision. It is not a workload identity platform: for production, use SPIRE.',
  facts: ['Rust', 'library crates + one CLI', 'Ed25519 and ES256', 'Apache-2.0'],
  status: {
    label: 'Pre-alpha (v0.10.1).',
    text: 'The specs are Internet-Drafts, and each crate pins a draft revision listed in the spec map. Not production-ready.',
  },
  primaryDoc: { slug: 'spec-map', label: 'Spec map' },
  verify:
    'Each release has a cosign-signed SHA256SUMS, a Sigstore bundle per asset, an SPDX SBOM and SLSA build provenance.',
  // docs/cncf-sandbox.md is left off the site: it is the draft of the CNCF
  // Sandbox application, not documentation for users. The README still links it
  // on GitHub.
  pages: [
    { src: 'docs/quickstart.md', slug: 'quickstart' },
    { src: 'README.md', slug: 'overview', title: 'Overview' },
    { src: 'SPEC-MAP.md', slug: 'spec-map', title: 'Spec map', group: 'Reference' },
    { src: 'conformance/README.md', slug: 'conformance', title: 'Conformance vectors', group: 'Reference' },
    { src: 'docs/implementation-status.md', slug: 'implementation-status', title: 'Implementation status', group: 'Reference' },
    { src: 'fuzz/README.md', slug: 'fuzzing', title: 'Fuzzing', group: 'Reference' },
    { src: 'ROADMAP.md', slug: 'roadmap', title: 'Roadmap', group: 'Project' },
    { src: 'CHANGELOG.md', slug: 'changelog', group: 'Project' },
    { src: 'RELEASING.md', slug: 'releasing', title: 'Releasing', group: 'Project' },
    { src: 'SECURITY.md', slug: 'security', title: 'Security policy', group: 'Project' },
    { src: 'CONTRIBUTING.md', slug: 'contributing', title: 'Contributing', group: 'Project' },
    { src: 'GOVERNANCE.md', slug: 'governance', title: 'Governance', group: 'Project' },
    { src: 'MAINTAINERS.md', slug: 'maintainers', title: 'Maintainers', group: 'Project' },
    { src: 'ADOPTERS.md', slug: 'adopters', title: 'Adopters', group: 'Project' },
    { src: 'CODE_OF_CONDUCT.md', slug: 'code-of-conduct', title: 'Code of Conduct', group: 'Project' },
  ],
  collapsed: ['Project'],
  quickstart: {
    setup: 'cargo build --release --locked -p wimsey-cli',
    path: ['target/release'],
    replace: [[/\b\d+\.\d+\.\d+\S*/g, 'VERSION']],
  },
};
