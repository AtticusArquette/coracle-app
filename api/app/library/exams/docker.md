? 1 | DCA: Installation and Configuration | What do cgroups do for a container?
* Limit how much CPU and memory it can use
- Give it its own view of processes and the network
- Store the layers of its image
- Encrypt traffic between containers
> Namespaces decide what a container can see. Cgroups decide what it can use.
? 1 | DCA: Networking | You run `docker run -d -p 8080:80 nginx`. Which address answers on your machine?
* `http://localhost:8080`
- `http://localhost:80`
- Both ports
- Neither, without `EXPOSE`
> It is `host:container`. `EXPOSE` is only a note in the image and publishes nothing.
? 1 | DCA: Storage and Volumes | You remove a Postgres container that had no volume, and start it again. Where is the data?
* Gone, with the container's writable layer
- In the image, which the container wrote to
- In `/var/lib/docker/volumes`, ready to be used again
- Still in memory until Docker restarts
> Images never change. (The official Postgres image does declare an anonymous volume, but a new container doesn't pick the old one up by itself.)
? 2 | DCA: Image Creation, Management, and Registry | Every code change makes `npm ci` run again in your build. What is the fix?
* Copy the package files and install before copying the rest of the code
- Put all the commands in one `RUN`, so that there is only one layer
- Build with `--no-cache`
- Use `ADD` instead of `COPY`
> A layer is built again when anything above it changes. With `COPY . .` first, every edit counts as a change.
? 2 | DCA: Image Creation, Management, and Registry | The image has `ENTRYPOINT ["python", "app.py"]` and `CMD ["--port", "80"]`. What does `docker run img --port 9000` start?
* `python app.py --port 9000`
- `python app.py --port 80 --port 9000`
- `--port 9000`
- `python app.py --port 80`
> Arguments after the image replace `CMD` and are added to `ENTRYPOINT`.
? 2 | DCA: Networking | Two containers were started with plain `docker run` on the default bridge. `ping db` from one to the other fails. Why?
* The default bridge has no name lookup between containers
- Containers can only reach each other through published ports
- `ping` is blocked by cgroups
- Names only work with `--network host`
> Make a network with `docker network create` and put both on it. Compose does this for you.
? 2 | DCA: Image Creation, Management, and Registry | You deploy `myapp:latest` on two servers a week apart, and they behave differently. Why?
* The tag was moved to a newer image in between
- `latest` is built differently for every CPU
- Docker updates `latest` containers by itself
- The second server had the image cached
> A tag is a label that can be moved. A digest (`@sha256:...`) always means the same image.
? 2 | DCA: Storage and Volumes | Which command shows how much space images, containers, volumes and the build cache take up?
* `docker system df`
- `docker stats`
- `docker image ls -a`
- `docker info`
> `docker system prune` frees the space. It leaves volumes alone unless you add `--volumes`.
? 3 | Not in the exam spec | A container ends with exit code 137 and `OOMKilled: true`. What happened?
* It used more memory than its limit, and the kernel killed it
- The command in the image wasn't found
- Someone ran `docker stop`, and the program closed cleanly in time
- The program crashed on a bug in its own code
> 137 is 128 + 9, the signal SIGKILL. A clean stop is usually 143 or 0, and 127 means "command not found".
? 3 | DCA: Security | A build needs a private npm token. Which way keeps it out of the finished image and its history?
* `RUN --mount=type=secret,id=npm ...`
- `ARG NPM_TOKEN`, and unset it at the end
- `COPY .npmrc .`, and delete it in the next step
- `ENV NPM_TOKEN`, overridden when it runs
> `ARG` values show up in `docker history`, and a file deleted in a later layer is still in the earlier one.
? 3 | DCA: Orchestration | A Swarm has 4 managers. How many can fail before it can no longer be changed?
* 1
- 2
- 3
- None
> A majority of 4 is 3, so only one may go. Three managers survive exactly as much, which is why you use odd numbers.
? 3 | Not in the exam spec | An image built on an Apple laptop fails on your Linux server with `exec format error`. What do you do?
* Build for the server: `docker build --platform linux/amd64`
- Add execute permission to the entrypoint
- Install the same Docker version on the laptop and the server
- Run it with `--privileged`
> The laptop made an arm64 image. `docker buildx build --platform linux/amd64,linux/arm64` makes both.
