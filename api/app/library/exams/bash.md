? 1 | Linux Essentials 012.3: Files, Directories and Paths | You are in `/var/log/nginx`. Where does `cd ../../lib` take you?
* `/var/lib`
- `/lib`
- `/var/log/lib`
- `/var/log/nginx/lib`
> Each `..` goes up one folder: first to `/var/log`, then to `/var`. Then `lib` goes down from there.
? 1 | Linux Essentials 013.2: Redirections and String Processing | A cron job runs `report.sh > report.txt` every night. What is in the file after a week?
* Only the last night's report
- Seven reports, oldest first
- Seven reports, newest first
- Nothing, because cron has no screen
> `>` empties the file before writing. `>>` would have kept all seven.
? 1 | Linux Essentials 015.3: Filesystem Permissions and Ownership | A file has the mode 640, owner `app` and group `web`. What can another user in the group `web` do?
* Read it, but not change it
- Read and change it
- Nothing at all
- Run it as a program, but not read it
> 6 is read and write for the owner, 4 is read for the group, and 0 is nothing for everyone else.
? 2 | LPIC-1 103.4: Use streams, pipes and redirects | You run `make 2>&1 > build.log` and the errors still appear on screen. Why?
* Errors were pointed at the screen before the output was moved to the file
- `make` writes its errors to the terminal directly, so they can't be redirected
- `2>&1` only works together with `>>`
- The file can only be opened by one stream at a time
> Redirections are read from left to right. At `2>&1` the output still meant the screen. Write `> build.log 2>&1`.
? 2 | LPIC-1 103.2: Process text streams using filters | Why does `uniq -c` usually need `sort` in front of it?
* It only joins lines that are the same and next to each other
- It refuses any input that isn't in alphabetical order already
- It reads the whole file into memory otherwise
- It counts words, and `sort` splits lines into words
> `uniq` compares each line with the one before it, and nothing else. Sorting puts the equal ones together.
? 2 | LPIC-1 103.5: Create, monitor and kill processes | A process ignores `kill 4312`. What should you understand before using `kill -9 4312`?
* It gets no chance to save its work or clean up after itself
- It also kills the process's parent
- It takes effect only once every other program has finished
- It needs root, even for your own processes
> Signal 9 is handled by the kernel, not the program. Lock files and half-written data stay behind.
? 2 | LPIC-1 105.2: Customize or write simple scripts | `rm -rf $dir/cache` runs in a script while `dir` is empty. What is deleted?
* `/cache`
- `cache` in the current folder
- Nothing, because `rm` refuses an empty variable
- The current folder
> The empty variable leaves `/cache`. `set -u` stops on a variable that was never set, and `"${dir:?}"` stops on an empty one as well.
? 2 | LPIC-1 109.3: Basic network troubleshooting | A service answers on the server at `127.0.0.1:8080`, but not from other machines. `ss -tlnp` shows `127.0.0.1:8080`. What is the cause?
* It listens only on the loopback address
- The firewall is blocking port 8080
- DNS points at the wrong server
- The port is already used by another program
> A socket on 127.0.0.1 accepts connections from the same machine only. Make it listen on `0.0.0.0` or a specific address; then look at the firewall.
? 3 | Not in the exam spec | A script starts with `set -euo pipefail`. It stops at `count=$(grep -c ERROR app.log)` on a day with no errors. Why?
* `grep` exits with 1 when it finds nothing, and `-e` treats that as a failure
- `grep -c` prints nothing when the count is zero
- `-u` rejects a variable that holds 0
- `pipefail` doesn't allow a command inside `$( )`, so the script gives up there
> It did print 0, and then exited with 1. Write `count=$(grep -c ERROR app.log || true)` if no matches is a normal result.
? 3 | LFCS: Storage | `df -h` says a disk is full, but `du` finds only half of it in use. What is the likely cause?
* A deleted file is still held open by a running process
- The filesystem has run out of inodes for new files
- `du` counts compressed sizes
- `df` includes the swap partition
> The space comes back when the last process closes the file. Find it with `lsof +L1`, then restart that process. This often follows deleting a big log by hand.
? 3 | LFCS: Operations Deployment | You edited `/etc/systemd/system/api.service` and ran `systemctl restart api`. The old settings are still used. What was missed?
* `systemctl daemon-reload`
- `systemctl enable api`
- `systemctl mask api`
- A reboot, which unit files always need
> systemd keeps unit files in memory. It has to be told to read them again, and `systemctl status` warns you when they differ.
? 3 | LFCS: Networking | `curl https://api.internal` fails with "Could not resolve host", but `curl https://10.0.3.4` connects. Where do you look?
* Name lookup: `/etc/resolv.conf`, `/etc/hosts` and the DNS server
- The default route in `ip route`
- The certificate on the server
- The firewall: the rule for port 443 on the server and in between
> Reaching the address proves that routing and the port are fine. Only turning the name into an address fails.
