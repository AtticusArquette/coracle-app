? 1 | Go basics | What does this print? `var s []string; fmt.Println(len(s), s == nil)`
* `0 true`
- `0 false`
- It panics, because `s` was never made
- It doesn't compile
> The zero value of a slice is nil, and a nil slice works: it has length 0 and you can append to it.
? 1 | Go basics | In package `store` there is `func open()`. Your `main` package calls `store.open()`. What happens?
* It doesn't compile: the name starts with a small letter
- It works, because both packages are in the same module
- It works, with a warning from `go vet`
- It panics when the call is reached
> A capital first letter is what exports a name. Only `store.Open()` could be called from outside.
? 1 | Errors | What is the usual shape of a call that can fail in Go?
* `f, err := os.Open(p)` followed by `if err != nil`
- `try { f = os.Open(p) } catch (err) { return err }`
- `os.Open(p).orElse(err)`
- `defer os.Open(p)` and then `recover()`
> Errors are ordinary values that are returned. `panic` and `recover` are for bugs, not for a missing file.
? 2 | Types | `s := []int{1, 2, 3}; t := s[:2]; t[0] = 9`. What is `s[0]`?
* `9`
- `1`
- `0`
- It doesn't compile
> A slice is a view onto an array, and `t` looks at the same one as `s`. Use `slices.Clone` for a copy of your own.
? 2 | Types | `var m map[string]int; m["a"] = 1`. What happens?
* It panics
- The map holds one entry
- It doesn't compile
- Nothing; the write is ignored
> Reading from a nil map is fine, but writing to one panics. Make it first: `m := map[string]int{}`.
? 2 | Errors | A function returns `fmt.Errorf("read config: %w", err)`. What does `%w` allow that `%v` doesn't?
* `errors.Is` can still find the original error
- The message includes a stack trace
- The error is written to the log as well as returned
- The caller can change the message
> `%v` pastes in the text and forgets the error. `%w` keeps it inside, where `errors.Is` and `errors.As` can look.
? 2 | Services | Why write `defer resp.Body.Close()` after checking the error from `http.Get`, and not before?
* If the call failed, `resp` is nil and using it panics
- `defer` only works after an `if`
- Closing early would throw the answer away
- The server doesn't send the body until the error is checked
> Also read the body to the end if you want the connection to be used again.
? 2 | Modules and tools | You build with `CGO_ENABLED=0 GOOS=linux go build` for a `scratch` image. What does `CGO_ENABLED=0` give you?
* A binary that doesn't need the system's C library
- A smaller binary, with debug details removed
- A binary for every CPU type at once
- A build without network access
> `scratch` holds nothing at all, so a binary that looks for libc wouldn't start. Stripping debug details is `-ldflags="-s -w"`.
? 3 | Concurrency | A handler starts a goroutine that sends on an unbuffered channel. The handler gives up after a timeout and nobody receives. What happens to the goroutine?
* It waits on the send for ever, and is leaked
- It is stopped when the handler returns
- It panics with "send on closed channel" a moment later
- The value is dropped and it carries on
> Goroutines aren't tied to the function that started them. Give the channel a buffer of 1, or `select` on `ctx.Done()` too.
? 3 | Concurrency | Who should close a channel that several goroutines send on?
* One place that knows all the senders have finished
- The receiver, once it has enough
- Each sender, when it is done
- Whichever sender happens to finish its work first
> A send on a closed channel panics, and so does closing twice. A `WaitGroup` and one goroutine that closes after `Wait()` is the usual way.
? 3 | Services | Why shouldn't a production service use `http.Get`?
* The default client has no timeout
- It can't talk HTTPS
- It opens a new connection for every request
- It ignores proxies
> One server that never answers can hold up a goroutine for ever. Make your own `http.Client{Timeout: 10 * time.Second}` and share it.
? 3 | Services | Kubernetes sends SIGTERM to your Go server. What does `srv.Shutdown(ctx)` do?
* Stops taking new connections, and lets the running requests finish
- Closes every connection at once
- Restarts the server with a new context
- Tells the load balancer to send new traffic to the other pods
> The context sets how long you are willing to wait. Keep it shorter than the pod's `terminationGracePeriodSeconds`.
