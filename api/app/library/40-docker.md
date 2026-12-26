# Docker

> Images, containers, networks and Compose, as you meet them when something is broken.

group: Platform
levels: First containers | Docker Certified Associate | Harder and beyond

## Containers

**What is a container, really?**

A normal Linux process with a restricted view. Namespaces limit what it can see (its own processes, network, files) and cgroups limit what it can use (CPU, memory). It shares the host's kernel, which is why it starts in milliseconds and why it is a weaker wall than a virtual machine.
level: 1, DCA: Installation and Configuration

**Run nginx in the background, with host port 8080 going to its port 80**

The order is host:container. `-p 127.0.0.1:8080:80` keeps it to this machine; a plain `-p` listens on every interface and usually goes around `ufw`.
$ docker run -d -p 8080:80 nginx
$ docker run -p 8080:80 -d nginx
level: 1, DCA: Networking

**Open a shell in the running container `web`**

`-it` gives you an interactive terminal. Slim images may only have `sh`; distroless ones have no shell at all, so there use `docker debug` or a second container sharing its namespaces.
$ docker exec -it web sh
$ docker exec -it web bash
level: 1, Not in the exam spec

**Follow the last 100 lines of the container `api`'s logs**

Docker collects what the process writes to stdout and stderr. If the app logs to a file inside the container, this shows nothing.
$ docker logs -f --tail 100 api
$ docker logs --tail 100 -f api
level: 1, Not in the exam spec

**A container exits as soon as it starts. How do you find out why?**

`docker ps -a` shows it and its exit code, and `docker logs NAME` shows what it said. If that isn't enough, start the same image with a shell instead: `docker run -it --entrypoint sh IMAGE`. A container lives exactly as long as its main process, so a server that puts itself in the background makes the container exit.
level: 2, Not in the exam spec

**What do exit codes 137, 143, 126 and 127 mean?**

- `137` = 128 + 9: killed with SIGKILL, often for running out of memory. `docker inspect` shows `OOMKilled`.
- `143` = 128 + 15: stopped by SIGTERM, a normal stop.
- `126`: the command was found but isn't executable.
- `127`: command not found.
level: 3, Not in the exam spec

**What happens to files written inside a container when it is removed?**

They go too. They were in its writable layer, which belongs to that one container. Stopping and starting keeps them; removing doesn't. Anything that matters goes in a volume.
level: 1, DCA: Storage and Volumes

**How does `docker stop` work?**

It sends SIGTERM, waits 10 seconds, then sends SIGKILL. If every stop takes exactly 10 seconds, your app isn't getting the signal, usually because the Dockerfile's CMD is in shell form and `sh` is process 1.
level: 2, Not in the exam spec

## Images and Dockerfiles

**What is an image layer?**

The file changes made by one Dockerfile instruction, stored once and shared by every image that uses it. Deleting a file in a later layer hides it but doesn't make the image smaller, and anyone can still read it. A secret copied in and then removed is still there.
level: 1, DCA: Image Creation, Management, and Registry

**Why copy `requirements.txt` before the rest of the code?**

Docker reuses a layer if nothing it depends on has changed, and rebuilds everything after the first change. Code changes often and dependencies rarely, so this order keeps the slow install step cached.
level: 2, DCA: Image Creation, Management, and Registry

**What is a multi-stage build for?**

Building in one image and shipping another. The first stage has the compilers; the last copies in only the result with `COPY --from=build`. The image is smaller, and there is less in it to attack or patch.
level: 2, DCA: Image Creation, Management, and Registry

**`CMD` or `ENTRYPOINT`?**

`ENTRYPOINT` is the program; `CMD` is its default arguments, or the whole command if there is no entrypoint. Arguments after the image name in `docker run` replace `CMD` and are added to `ENTRYPOINT`.
level: 2, DCA: Image Creation, Management, and Registry

**Why write `CMD ["app", "--port", "80"]` and not `CMD app --port 80`?**

The list (exec form) runs your app directly as process 1, so it receives SIGTERM. The plain form runs it under `/bin/sh -c`, which doesn't pass signals on, and shutdown waits for the 10 second kill.
level: 2, DCA: Image Creation, Management, and Registry

**Build the image `app:1.0` from the Dockerfile here**

The dot is the build context: the folder sent to the builder. Keep it small with a `.dockerignore`, and leave out `.git`, `node_modules` and `.env`.
$ docker build -t app:1.0 .
level: 1, DCA: Image Creation, Management, and Registry

**What is the difference between `COPY` and `ADD`?**

`COPY` copies. `ADD` can also fetch URLs and unpacks local tar files, which can surprise you. Use `COPY` unless you want one of those.
level: 1, DCA: Image Creation, Management, and Registry

**Why is deploying `:latest` a bad idea?**

It is just a name that moves. You can't tell what is running, two servers can have different versions, and there is no clear version to roll back to. Deploy a tag that never changes, such as the commit SHA, or a digest (`@sha256:...`), which can't.
level: 2, DCA: Image Creation, Management, and Registry

**How do you get a secret into a build without leaving it in the image?**

`RUN --mount=type=secret,id=npm ...` with `docker build --secret id=npm,src=.npmrc .`. It exists only while that step runs. `ARG` and `ENV` both show up in `docker history`.
level: 3, DCA: Security

**How do you make a container safer with little effort?**

- Run as a non-root user (`USER 10001`).
- Start from a small base image and rebuild often.
- `--read-only`, with a tmpfs where it needs to write.
- `--cap-drop ALL`, adding back only what it needs.
- Never mount `/var/run/docker.sock`: whoever has it is root on the host.
level: 3, DCA: Security

## Data and networking

**Volume or bind mount?**

A named volume is managed by Docker and suits data such as a database. A bind mount maps a folder of yours, which suits editing code during development. With a bind mount, the file owner's numeric id must make sense both inside and outside.
level: 1, DCA: Storage and Volumes

**How do containers find each other by name?**

On a network you created (Compose always makes one), Docker runs a DNS server, so `db` resolves to that container. The default `bridge` network doesn't do this.
level: 2, DCA: Networking

**The API container can't reach Postgres at `localhost:5432`. Why?**

Inside a container, `localhost` is that container. Use the service name, `db:5432`. To reach something on the host itself, use `host.docker.internal` (on Linux, add `--add-host=host.docker.internal:host-gateway`).
level: 2, DCA: Networking

**Do you need to publish a port for one container to reach another?**

No. On the same network they connect straight to each other's container port. Publishing is only for traffic from outside, so a database usually needs none.
level: 2, DCA: Networking

**What is the difference between `EXPOSE 80` and `-p 80:80`?**

`EXPOSE` is a note in the image saying which port the app uses. It opens nothing. `-p` is what makes it reachable.
level: 1, DCA: Networking

**You changed `POSTGRES_PASSWORD` and now the login fails. Why?**

The Postgres image reads it only when it creates its data folder the first time. After that, the password is in the database. Change it with `ALTER USER`, and then update the variable to match.
level: 3, DCA: Storage and Volumes

## Compose

**Start the Compose stack in the background, rebuilding images**

$ docker compose up -d --build
$ docker compose up --build -d
level: 1, Not in the exam spec

**Stop and remove the stack's containers, keeping its data**

Adding `-v` would also delete the named volumes, and your database with them.
$ docker compose down
level: 1, Not in the exam spec

**`depends_on` is set, but the API still starts before the database is ready. Why?**

By default it only waits for the container to start. Give the database a `healthcheck`, and use `condition: service_healthy`. The app should still retry: databases also restart later on.
level: 3, Not in the exam spec

**Where does Compose read `.env`, and what is it for?**

From the project folder, to fill in `${VARIABLES}` in the YAML. It does not put them inside the container; `environment:` or `env_file:` does that. `docker compose config` shows the final result.
level: 2, Not in the exam spec

**What does `compose.override.yaml` do?**

Compose loads it automatically on top of `compose.yaml`. Put development extras in it (ports, hot reload), and on the server name only the files you want with `-f compose.yaml`.
level: 2, Not in the exam spec

## Everyday

**See what Docker is using the disk for**

Then `docker system prune` removes stopped containers, unused networks and dangling images. `-a` takes all unused images as well, and `--volumes` goes for volumes too, so read the prompt.
$ docker system df
level: 2, DCA: Storage and Volumes

**Show live CPU and memory use for each container**

$ docker stats
level: 1, Not in the exam spec

**Print only the IP address of the container `web`**

`--format` (or `-f`) takes a Go template, so you can pull out any field.
$ docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' web
$ docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' web
level: 3, DCA: Networking

**An image built on your laptop fails on the server with `exec format error`. Why?**

Wrong processor type: built for ARM, run on x86, or the other way round. Build for the target with `docker buildx build --platform linux/amd64`. The other cause is a script without a `#!` line at the top.
level: 3, Not in the exam spec

**What do containerd and runc do?**

`runc` creates one container: it sets up the namespaces and starts the process. `containerd` manages images and running containers, and calls `runc`. Docker sits on top of containerd, and Kubernetes talks to containerd directly, without Docker.
level: 3, Not in the exam spec

**What is Docker Swarm, and what do you type to start one?**

Docker's own orchestrator: several machines acting as one, running services with a set number of copies. `docker swarm init` makes this machine a manager and prints a `docker swarm join` command for the others. Few places choose it now, but it is the largest part of the DCA exam (25%).
level: 3, DCA: Orchestration

**Scale the Swarm service `web` to 5 copies**

`docker service update --replicas 5 web` does the same.
$ docker service scale web=5
$ docker service update --replicas 5 web
$ docker service update --replicas=5 web
level: 3, DCA: Orchestration

**In Swarm, what is the difference between a replicated and a global service?**

Replicated runs the number of copies you ask for, wherever they fit. Global runs exactly one on every node, including nodes that join later: right for log collectors and monitoring agents. Kubernetes calls them Deployment and DaemonSet.
level: 3, DCA: Orchestration

**How many of 5 Swarm managers can you lose?**

Two. Managers agree by majority (Raft), so N managers survive the loss of (N-1)/2, rounded down. Four managers survive only one, the same as three, which is why you use odd numbers. Without a majority the running containers carry on, but you can't change anything.
level: 3, DCA: Orchestration
