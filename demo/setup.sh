# shellcheck shell=bash
# Sourced, hidden, at the start of demo/demo.tape: builds wimsey-demo into a
# throwaway directory and puts it first on PATH. Its keys and clock are fixed
# constants in crates/demo, so every run prints the same bytes. Build output
# goes to a log: cargo's warnings would scroll the marker out of Wait's view.
demo_dir=$(mktemp -d "${TMPDIR:-/tmp}/wimsey-demo.XXXXXX")
cargo build -q -p wimsey-demo >"$demo_dir/build.log" 2>&1 || { tail -20 "$demo_dir/build.log"; return 1; }
cp target/debug/wimsey-demo "$demo_dir/" || return 1
export PATH="$demo_dir:$PATH"
export PS1='\[\e[38;2;255;91;20m\]$\[\e[0m\] '
demo_cleanup() { rm -rf "$demo_dir"; }
