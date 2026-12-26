# Bash

> The shell you use on every server: moving around, text tools, pipes and scripts. Half of it is typed, in a real Bash.

group: Shell and languages
levels: Linux Essentials | LPIC-1 | LFCS and real scripts

## Finding your way

**Show where you are**

`pwd`: print working directory.
run$ pwd
level: 1, Linux Essentials 012.3: Files, Directories and Paths

**List everything here, including hidden files, in long format**

`-l` is the long format (permissions, owner, size, date) and `-a` includes names starting with a dot.
run$ ls -la
run$ ls -l -a
level: 1, Linux Essentials 012.3: Files, Directories and Paths

**Show the first 3 lines of `app.log`**

`head` shows 10 lines unless you say otherwise.
run$ head -n 3 app.log
run$ head -3 app.log
level: 1, Linux Essentials 013.2: Redirections and String Processing

**Show the last 5 lines of `app.log`**

On a live server, `tail -f` keeps following the file as it grows. `tail -F` also survives log rotation, because it reopens the name.
run$ tail -n 5 app.log
run$ tail -5 app.log
level: 1, Linux Essentials 013.2: Redirections and String Processing

**Create the folder `backups/2026/dec` in one go**

`-p` makes missing parents, and doesn't complain if the folder already exists. That makes it safe to run twice in a script.
run$ mkdir -p backups/2026/dec
level: 1, Linux Essentials 012.4: File and Directory Management

**Copy the whole `scripts` folder to `scripts.bak`**

`-r` copies folders with everything in them. `-a` does the same and also keeps permissions, owners and times.
run$ cp -r scripts scripts.bak
run$ cp -a scripts scripts.bak
level: 1, Linux Essentials 012.4: File and Directory Management

**Rename `notes.txt` to `todo.txt`**

There is no rename command: `mv` does both jobs.
run$ mv notes.txt todo.txt
level: 1, Linux Essentials 012.4: File and Directory Management

**What is the difference between an absolute and a relative path?**

An absolute path starts with `/` and means the same thing everywhere. A relative path starts from where you are now. Cron jobs and systemd units start somewhere you may not expect, so use absolute paths in them.
level: 1, Linux Essentials 012.3: Files, Directories and Paths

## Searching

**Show the lines in `app.log` that contain `ERROR`**

`grep` prints matching lines.
run$ grep ERROR app.log
level: 1, Linux Essentials 013.2: Redirections and String Processing

**Count the `ERROR` lines in `app.log`**

`-c` counts matching lines, so there is no need to pipe into `wc -l`.
run$ grep -c ERROR app.log
run$ grep ERROR app.log | wc -l
level: 1, Linux Essentials 013.2: Redirections and String Processing

**Show lines in `app.log` that do NOT contain `INFO`**

`-v` inverts the match.
run$ grep -v INFO app.log
level: 2, LPIC-1 103.7: Search text files using regular expressions

**Search every file under this folder for `TODO`, showing line numbers**

`-r` goes into folders and `-n` adds line numbers.
run$ grep -rn TODO .
run$ grep -nr TODO .
run$ grep -rn TODO
level: 2, LPIC-1 103.7: Search text files using regular expressions

**Find every file ending in `.log`, at any depth**

Quote the pattern. Without quotes the shell expands `*.log` itself, before `find` ever sees it.
run$ find . -name '*.log'
run$ find . -type f -name '*.log'
level: 2, LPIC-1 103.3: Perform basic file management

**Find `.log` files and delete them, in one command**

Run it without `-delete` first to see what would go. `-delete` must come last: `find` acts from left to right, so `find . -delete -name '*.log'` deletes everything.
run$ find . -name '*.log' -delete
run$ find . -type f -name '*.log' -delete
run$ find . -name '*.log' -exec rm {} \;
run$ find . -name '*.log' -exec rm {} +
level: 2, LPIC-1 103.3: Perform basic file management

**`grep` exits with 1 in your script. Is that an error?**

Not necessarily. `grep` exits 0 when it finds a match, 1 when it finds none, and 2 on a real error. Under `set -e` a perfectly normal "no match" therefore stops the script. Write `if grep -q ...; then`, or add `|| true` where no match is fine.
level: 2, LPIC-1 105.2: Customize or write simple scripts

## Text tools

**Print the first column of `servers.csv` (comma-separated)**

`-d` sets the delimiter and `-f` picks the field. In `awk` the same thing is `-F,` and `$1`.
run$ cut -d, -f1 servers.csv
run$ awk -F, '{print $1}' servers.csv
level: 1, Linux Essentials 013.2: Redirections and String Processing

**List the unique client addresses in `access.log` (first field), sorted**

`uniq` only removes duplicates that are next to each other, so it nearly always follows `sort`. `sort -u` does both.
run$ awk '{print $1}' access.log | sort -u
run$ awk '{print $1}' access.log | sort | uniq
run$ cut -d' ' -f1 access.log | sort -u
level: 2, LPIC-1 103.2: Process text streams using filters

**Count the requests per client address in `access.log`, busiest first**

The classic pipeline for "who is hammering this server?": pull out the field, sort, count, then sort by the count (`-n` numeric, `-r` reversed).
run$ awk '{print $1}' access.log | sort | uniq -c | sort -rn
run$ cut -d' ' -f1 access.log | sort | uniq -c | sort -rn
level: 2, LPIC-1 103.2: Process text streams using filters

**Print `config.json`'s `database.host` value, without quotes**

`-r` means raw: a string comes out without its quotes, ready to use in a script.
run$ jq -r .database.host config.json
run$ jq -r '.database.host' config.json
level: 3, Not in the exam spec

**Print `app.log` with every `ERROR` changed to `FAIL` (don't change the file)**

`s/old/new/` replaces the first match on each line; a `g` on the end replaces them all. Adding `-i` would edit the file itself.
run$ sed 's/ERROR/FAIL/' app.log
run$ sed 's/ERROR/FAIL/g' app.log
level: 2, LPIC-1 103.2: Process text streams using filters

**Change `staging` to `production` everywhere in `deploy.yaml`, in the file itself**

`-i` edits in place. On macOS it needs an argument (`-i ''`), which catches people out in scripts shared between the two.
run$ sed -i 's/staging/production/g' deploy.yaml
level: 2, LPIC-1 103.2: Process text streams using filters

**Add up the `cpu` column (4th) of `servers.csv`, skipping the header**

`NR` is the line number, so `NR>1` skips the header. `END` runs once, after the last line.
run$ awk -F, 'NR>1 {s+=$4} END {print s}' servers.csv
run$ awk -F, 'NR>1{sum+=$4}END{print sum}' servers.csv
run$ tail -n +2 servers.csv | awk -F, '{s+=$4} END {print s}'
level: 3, Not in the exam spec

**When would you use `grep`, `sed` or `awk`?**

- `grep` chooses lines.
- `sed` edits lines, usually by find and replace.
- `awk` works with columns, and can do sums.

If it needs two `awk` programs glued together, it probably wants Python.
level: 2, LPIC-1 103.2: Process text streams using filters

## Redirection and pipes

**Save the `ERROR` lines of `app.log` into `errors.txt`**

`>` creates the file, or empties it first if it exists.
run$ grep ERROR app.log > errors.txt
level: 1, Linux Essentials 013.2: Redirections and String Processing

**Add the line `done` to the end of `notes.txt`**

`>>` appends. One missing `>` and the whole file is gone.
run$ echo done >> notes.txt
run$ echo "done" >> notes.txt
level: 1, Linux Essentials 013.2: Redirections and String Processing

**What does `cmd > out.txt 2>&1` do, and why does the order matter?**

It sends both normal output (1) and errors (2) to `out.txt`. `2>&1` means "send 2 to wherever 1 points **right now**". Written the other way round, `cmd 2>&1 > out.txt`, errors go to the terminal, because 1 still pointed there at the time.
level: 2, LPIC-1 103.4: Use streams, pipes and redirects

**Print a message to standard error**

`>&2` sends it to stderr, so it still shows when someone captures your script's normal output with `$(...)`.
$ echo "failed" >&2
$ echo failed >&2
$ >&2 echo "failed"
level: 2, LPIC-1 103.4: Use streams, pipes and redirects

**What does `set -o pipefail` change?**

Normally a pipeline's exit code is that of its last command, so `false | cat` succeeds. With `pipefail` it fails if any part fails. Without it, `pg_dump ... | gzip > backup.gz` reports success even when the dump failed, and you find out on the day you need the backup.
level: 3, Not in the exam spec

**What does `tee` do?**

Writes its input to a file and also passes it on: `make | tee build.log`. It also solves "sudo: permission denied" when redirecting. In `sudo echo x > /etc/file` your own shell does the writing, not sudo, so use `echo x | sudo tee /etc/file`.
level: 2, LPIC-1 103.4: Use streams, pipes and redirects

## Scripts

**What goes at the top of a safe Bash script?**

```bash
#!/usr/bin/env bash
set -euo pipefail
```

- `-e` stops at the first failing command.
- `-u` makes an unset variable an error, so `rm -rf "$DIR/"` can't become `rm -rf /`.
- `pipefail` lets a failure anywhere in a pipe count.
level: 3, Not in the exam spec

**Loop over the `.log` files in `logs/` and print each name**

Let the shell's glob list the files. Don't loop over the output of `ls`: names with spaces fall apart.
run$ for f in logs/*.log; do echo "$f"; done
run$ for f in logs/*.log; do echo $f; done
level: 1, Linux Essentials 013.3: Shell Scripting Basics

**Why should you nearly always write `"$file"` and not `$file`?**

Unquoted, the shell splits the value at spaces and expands any `*` in it. With `file="my notes.txt"`, `rm $file` tries to remove `my` and `notes.txt`. Shellcheck reports this as SC2086.
level: 2, LPIC-1 103.1: Work on the command line

**Print `yes` if `config.json` exists, otherwise `no`**

`-f` is true for a regular file, `-d` for a folder and `-e` for anything. `[[ ]]` is Bash's own, safer version of `[ ]`.
run$ if [[ -f config.json ]]; then echo yes; else echo no; fi
run$ [[ -f config.json ]] && echo yes || echo no
run$ [ -f config.json ] && echo yes || echo no
level: 2, LPIC-1 105.2: Customize or write simple scripts

**What do `$?`, `$#`, `$1` and `"$@"` mean?**

- `$?`: the exit code of the last command
- `$#`: how many arguments the script was given
- `$1`: the first argument
- `"$@"`: all the arguments, each kept whole. Always quote it.
level: 2, LPIC-1 105.2: Customize or write simple scripts

**What do `&&` and `||` do between two commands?**

`a && b` runs `b` only if `a` succeeded. `a || b` runs `b` only if `a` failed. `a && b || c` is not a true if/else: `c` also runs when `a` succeeds and `b` then fails.
level: 2, LPIC-1 105.2: Customize or write simple scripts

**What does `${PORT:-8080}` give you?**

The value of `PORT`, or `8080` if it is unset or empty. Its strict cousin, `${PORT:?set PORT}`, stops the script with that message instead.
level: 3, Not in the exam spec

**Store the number of lines in `app.log` in a variable `n`, then print it**

`$(...)` is replaced by the command's output. No spaces around `=`: `n = 5` tries to run a command called `n`. Reading with `<` stops `wc` printing the file name too.
run$ n=$(wc -l < app.log); echo "$n"
run$ n=$(wc -l < app.log); echo $n
run$ n=$(wc -l < app.log) && echo $n
run$ n=$(cat app.log | wc -l); echo $n
level: 2, LPIC-1 105.2: Customize or write simple scripts

**What is `trap 'rm -rf "$tmp"' EXIT` for?**

It runs that clean-up whenever the script ends, whether it finished, failed or was stopped with Ctrl+C. Without it, temporary files stay behind each time something goes wrong halfway.
level: 3, Not in the exam spec

**What is the difference between `source script.sh` and `./script.sh`?**

`./script.sh` runs in a new process, so its variables and any `cd` vanish when it ends. `source` (or `.`) runs the lines in your current shell, which is why `activate` for a Python venv has to be sourced.
level: 2, LPIC-1 105.1: Customize and use the shell environment

## Permissions and processes

**Make `scripts/deploy.sh` executable**

`+x` adds the execute permission. Git remembers it, so it survives a clone.
run$ chmod +x scripts/deploy.sh
run$ chmod 755 scripts/deploy.sh
run$ chmod a+x scripts/deploy.sh
level: 1, Linux Essentials 015.3: Filesystem Permissions and Ownership

**Make `.env.example` readable and writable by its owner only**

`6` is read (4) + write (2). The three digits are owner, group and everyone else. SSH refuses a private key with looser permissions than this.
run$ chmod 600 .env.example
level: 1, Linux Essentials 015.3: Filesystem Permissions and Ownership

**What do the numbers in `chmod 754` mean?**

One digit each for owner, group and others, adding up read 4, write 2 and execute 1. So: the owner can do everything (7), the group can read and run (5), others can read (4).
level: 1, Linux Essentials 015.3: Filesystem Permissions and Ownership

**What is the difference between `kill` and `kill -9`?**

`kill` sends SIGTERM (15), a request: the program can finish its work and close its files. `kill -9` sends SIGKILL, which the kernel carries out and the program never sees. Use it last, because it can leave half-written data and lock files. `docker stop` does the same two steps, ten seconds apart.
level: 2, LPIC-1 103.5: Create, monitor and kill processes

**Find which process is listening on port 8080**

`-l` listening, `-t` TCP, `-n` numbers rather than names, `-p` the process (needs root to see other people's).
$ ss -ltnp | grep 8080
$ sudo ss -ltnp | grep 8080
$ lsof -i :8080
$ sudo lsof -i :8080
$ ss -ltnp 'sport = :8080'
level: 2, LPIC-1 109.3: Basic network troubleshooting

**A disk is full. How do you find what is using it?**

`df -h` shows which filesystem is full. `du -xh --max-depth=1 / | sort -h` shows the biggest folders, then repeat inside the largest. If `du` can't account for the space, a deleted file is probably still held open: `lsof +L1` lists those, and restarting that process frees it. If `df -h` looks fine but writes fail, check `df -i`: you may be out of inodes.
level: 3, LFCS: Storage

**Show the last 50 lines of the `nginx` service's log, and keep following**

`-u` picks the unit, `-n` the number of lines, `-f` follows.
$ journalctl -u nginx -n 50 -f
$ sudo journalctl -u nginx -n 50 -f
level: 2, LPIC-1 108.2: System logging

**How do you run a long job on a server and safely log out?**

`tmux new -s work`, start the job, then detach with Ctrl+B, D. Later, `tmux attach -t work`. A job started plainly gets SIGHUP when your SSH session ends. For anything permanent, write a systemd service.
level: 2, LPIC-1 103.5: Create, monitor and kill processes

**Start the `nginx` service now, and at every boot**

`enable` alone only affects the next boot, and `start` alone is forgotten by it. `--now` does both.
$ sudo systemctl enable --now nginx
$ systemctl enable --now nginx
level: 3, LFCS: Operations Deployment

**Add the user `sam` to the `docker` group, keeping their other groups**

The `-a` matters: `usermod -G docker sam` on its own *replaces* every other group, `sudo` included. Sam has to log in again for it to take effect.
$ sudo usermod -aG docker sam
$ usermod -aG docker sam
$ sudo usermod -a -G docker sam
$ sudo gpasswd -a sam docker
level: 3, LFCS: Users and Groups

**You added a disk to `/etc/fstab`. How do you check the line before rebooting?**

Run `sudo mount -a`, which mounts everything listed that isn't mounted yet, and `findmnt --verify`, which checks the file. A bad line can stop a server from booting. Use the disk's UUID rather than `/dev/sdb1`, which can change, and add `nofail` if the machine should start without it.
level: 3, LFCS: Storage

**Show this machine's IP addresses, and its default route**

`ip addr` lists each interface and its addresses, and `ip route` lists where packets go: the `default via` line is the gateway. They replaced `ifconfig` and `route`.
level: 3, LFCS: Networking
