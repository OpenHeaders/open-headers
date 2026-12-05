/**
 * The line that installs the `oh` command on a machine — the release
 * feed's own script, one for each kind of shell — and the folder the
 * POSIX script puts the command in unless it is told another. The
 * script leaves the path as it is, so a shell that runs the command
 * right after adds that folder itself.
 */

export const OH_INSTALL_COMMAND_POSIX = 'curl -fsSL https://updates.openheaders.com/install.sh | sh';

export const OH_INSTALL_COMMAND_WINDOWS = 'powershell -c "irm https://updates.openheaders.com/install.ps1 | iex"';

export const OH_INSTALL_DIR_POSIX = '$HOME/.local/bin';
