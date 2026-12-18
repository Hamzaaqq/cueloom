# Reporting a security problem

Please avoid public issues for vulnerabilities. Use **Security → Report a vulnerability** if the private reporting option is available on GitHub. If unavailable, open an issue asking the maintainer to enable a private channel. Leave out reproduction details until a private channel is available.

Include the affected commit, operating system, browser or runtime, and the smallest synthetic file that reproduces the problem. Keep personal media, credentials, customer captions and identifying information out of reports.

## Handling files

- Use copies of recordings when editing. Confirm exported subtitles open before discarding a working copy.
- Treat downloaded HTML as executable code. Obtain the offline build from the project or build it locally with `python scripts/portable.py`.
- CueLoom processes files locally. Opening the hosted editor still sends normal page requests to GitHub Pages.
- Subtitle text is displayed as text in the editor. Other renderers can interpret markup differently. Avoid inserting untrusted captions into HTML.
- Use the CLI with ordinary user privileges. The CLI's `--force` option can replace a file. Shell redirection can overwrite an existing path even without that flag.

Fixes are developed on the main branch. Include your commit or version in reports so maintainers can reproduce the relevant behavior.
