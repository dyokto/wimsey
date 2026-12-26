//! Runs the committed conformance vectors as part of `cargo test`.
//!
//! The CLI is what other implementers point at their own vector copies; this
//! test is what stops the workspace from shipping an implementation that no
//! longer satisfies its own published contract.

use std::path::PathBuf;

use wimsey_conformance::run::run_dir;

fn conformance_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../conformance")
}

#[test]
fn every_vector_passes() {
    let report = run_dir(&conformance_dir()).expect("the vectors load");

    let failures: Vec<String> = report
        .checks
        .iter()
        .filter(|check| !check.passed)
        .map(|check| {
            format!(
                "{} {}: {}",
                check.vector,
                check.name,
                check.detail.as_deref().unwrap_or("no detail")
            )
        })
        .collect();

    assert!(
        failures.is_empty(),
        "failed checks:\n{}",
        failures.join("\n")
    );
    assert!(
        report.passed() > 0,
        "the runner found no checks to run, which means the manifest is empty"
    );
}

/// The places that state which draft revisions the vectors cover agree: the
/// manifest, the pins in `SPEC-MAP.md`, the table in `README.md`, and the layout
/// list in `conformance/README.md`.
#[test]
fn the_documented_draft_versions_match_the_vectors() {
    let root = conformance_dir().join("..");
    let read = |name: &str| std::fs::read_to_string(root.join(name)).expect("the file is readable");
    let (spec_map, readme) = (read("SPEC-MAP.md"), read("README.md"));
    let layout = read("conformance/README.md");

    for entry in wimsey_conformance::generate::manifest().vectors {
        let (draft, revision) = entry.spec.rsplit_once('-').expect("a draft has a revision");
        assert!(
            spec_map.contains(&format!("| `{draft}` | -{revision} |")),
            "SPEC-MAP.md does not pin {}",
            entry.spec
        );
        assert!(
            readme.contains(&format!("| `{}` | `{}` |", entry.suite, entry.spec)),
            "README.md does not list {} for the {} suite",
            entry.spec,
            entry.suite
        );
        assert!(
            layout
                .lines()
                .any(|line| line.split_whitespace().eq([&entry.path, &entry.spec])),
            "conformance/README.md does not list {} as {}",
            entry.path,
            entry.spec
        );
    }
}
