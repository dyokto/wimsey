# The README demo. Render with demo/render.sh (vhs v0.12.1); the theme and
# shared settings come from demo/style/. Set lines go first: vhs ignores a
# Set that comes after any other command. The whole run fits on one screen.
Set Width 1400
Set Height 1120
Require cargo

# Build out of sight. The marker is split with quotes so it only appears in
# the command's output, never in the typed line, or Wait would match the
# moment it was typed. A failed setup never prints it, so the render fails.
Hide
Type `source demo/setup.sh && echo "SETUP""_OK"`
Enter
Wait+Screen@600s /SETUP_OK/
Type "clear"
Enter
Sleep 300ms
Show

# Service A gets a WIT and signs a request to service B. A middlebox that
# only adds a header is accepted; one that rewrites the path or the body is
# refused. Steps 5 and 6 carry the same identity as a WPT and over mTLS.
Type "wimsey-demo"
Sleep 600ms
Enter
Wait
Sleep 14s

Hide
Type "demo_cleanup"
Enter
