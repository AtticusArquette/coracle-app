# Prometheus

> Metrics, PromQL and alerts: how to ask a running system what is wrong with it.

group: Platform
levels: PCA: the ideas | PCA: working knowledge | PCA and beyond: the hard parts

## How it works

**Does Prometheus pull or push?**

It pulls. Every so often (15 to 60 seconds, commonly) it fetches `/metrics` from each target. So it knows straight away when a target is gone, and you can look at the same page in a browser. Jobs too short to be scraped use the Pushgateway.
level: 1, PCA: Observability Concepts

**What identifies a time series?**

The metric name plus every label and its value. `http_requests_total{route="/", status="200"}` and the same with `status="500"` are two separate series.
level: 1, PCA: Prometheus Fundamentals

**What is high cardinality, and why does it hurt?**

Too many different label values, and so too many series. A `user_id` label with 100,000 users makes 100,000 series per metric, each taking memory. Label by things with few values: the route **template**, not the URL.
level: 2, PCA: Prometheus Fundamentals

**What are the four metric types?**

- **Counter**: only goes up (requests). Resets to 0 on restart.
- **Gauge**: goes up and down (memory, queue length).
- **Histogram**: counts into buckets (latency). Can be added up across pods.
- **Summary**: percentiles worked out in the app. Can't be added up across pods.
level: 1, PCA: Observability Concepts

**What does `up == 0` tell you?**

Prometheus failed to scrape that target: it is down, unreachable, or `/metrics` gave an error. Prometheus writes `up` itself on every scrape, so it is the simplest useful alert.
level: 1, PCA: Prometheus Fundamentals

**What do service discovery and relabelling do?**

Service discovery finds targets for you, for example every pod in the cluster. Relabelling then filters them and rewrites their labels before scraping. `metric_relabel_configs` runs after the scrape, and is where you drop expensive metrics.
level: 2, PCA: Observability Concepts

**How long does Prometheus keep data?**

15 days by default, on its own disk (`--storage.tsdb.retention.time`). For longer, or for many clusters in one place, send it on with `remote_write` to something like Mimir, Thanos or VictoriaMetrics.
level: 1, PCA: Prometheus Fundamentals

## PromQL

**Requests per second over the last 5 minutes, from the counter `http_requests_total`**

A counter's raw value is meaningless on its own. `rate` gives the average increase per second and copes with resets.
$ rate(http_requests_total[5m])
level: 1, PCA: PromQL

**Total requests per second for each `route`**

Always `rate` first, then `sum`. The other way round, a restart of one pod looks like a drop in the total, and the result is wrong.
$ sum by (route) (rate(http_requests_total[5m]))
$ sum(rate(http_requests_total[5m])) by (route)
level: 2, PCA: PromQL

**The share of requests failing with a 5xx `status`**

`=~` matches a regular expression, which must fit the whole value. Multiply by 100 for a percentage.
$ sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))
level: 2, PCA: PromQL

**The 95th percentile latency, from the histogram `http_request_duration_seconds`**

Keep the `le` label (the bucket's upper edge) when you sum, or there is nothing left to work with. The answer is an estimate, as good as your buckets.
$ histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))
$ histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))
level: 2, PCA: PromQL

**`rate`, `irate` or `increase`?**

- `rate`: the average per second across the window. Use it for alerts and most graphs.
- `irate`: only the last two points. Jumpy, for zooming in.
- `increase`: the total over the window, which is `rate` times its length. It can come out as a fraction.
level: 2, PCA: PromQL

**Why should a `rate` window be at least four times the scrape interval?**

`rate` needs two points at the very least. With a 30s scrape and `[1m]`, one missed scrape leaves a gap. Grafana's `$__rate_interval` works out a safe window for you.
level: 3, PCA: PromQL

**What is the difference between an instant vector and a range vector?**

`up` is an instant vector: one latest value per series. `up[5m]` is a range vector: all the values in the last five minutes. `rate` needs a range; a graph needs an instant vector.
level: 1, PCA: PromQL

**The 5 pods using the most memory, by `container_memory_working_set_bytes`**

The working set is what the kernel weighs up when deciding whether to OOM-kill, so it is a better figure than total usage, which includes cache that can be freed.
$ topk(5, sum by (pod) (container_memory_working_set_bytes))
$ topk(5, sum(container_memory_working_set_bytes) by (pod))
level: 2, PCA: PromQL

**Will the disk fill up within 4 hours, going by the last 6 hours of `node_filesystem_avail_bytes`?**

`predict_linear` draws a straight line through the data and carries it on. It beats a fixed "90% full" alert, which fires on big disks that are fine and too late on small ones filling fast.
$ predict_linear(node_filesystem_avail_bytes[6h], 4 * 3600) < 0
$ predict_linear(node_filesystem_avail_bytes[6h], 4*3600) < 0
$ predict_linear(node_filesystem_avail_bytes[6h], 14400) < 0
level: 3, PCA: PromQL

**How do you alert on a metric that has disappeared?**

`absent(up{job="api"})` gives 1 when nothing matches. An ordinary expression over a missing series gives nothing at all, so the alert stays silent just when you need it.
level: 3, PCA: PromQL

**Why does dividing two metrics sometimes return nothing?**

The labels on both sides must match exactly. Use `on (pod)` or `ignoring (code)` to say which count, and `group_left` when one side has many series for each on the other.
level: 3, PCA: PromQL

## Instrumenting and exporting

**What are RED and USE?**

- **RED**, for services: Rate, Errors, Duration.
- **USE**, for resources: Utilisation, Saturation, Errors.

RED tells you users are suffering; USE helps to find out which machine or disk is why.
level: 1, PCA: Observability Concepts

**What is an exporter?**

A small program that turns something else's figures into the Prometheus format: `node_exporter` for Linux, `postgres_exporter` for Postgres. `blackbox_exporter` tests from outside: does this URL answer, and when does the certificate expire?
level: 1, PCA: Instrumentation and Exporters

**node_exporter, cAdvisor and kube-state-metrics: who tells you what?**

- `node_exporter`: the machine (disk, CPU, memory).
- cAdvisor (inside the kubelet): each container's use.
- `kube-state-metrics`: the objects (wanted replicas, pod status).
level: 2, PCA: Instrumentation and Exporters

**How should you name a metric?**

`app_thing_unit`, in base units: `http_request_duration_seconds`, `process_resident_memory_bytes`. Counters end in `_total`. Don't put label values in the name.
level: 1, PCA: Instrumentation and Exporters

**What is a ServiceMonitor?**

An object from the Prometheus Operator that says "scrape the Services with these labels, on this port". If nothing is scraped, check that its own labels match the Prometheus's `serviceMonitorSelector`, and that it names the Service's port correctly.
level: 3, Not in the exam spec

## Alerting

**What does `for: 10m` do in an alert rule?**

The condition must hold for ten minutes before the alert fires; until then it is `pending`. It filters out blips, and costs you ten minutes of warning.
level: 2, PCA: Alerting & Dashboarding

**Who does what: Prometheus or Alertmanager?**

Prometheus works out the rules and decides that something is firing. Alertmanager decides who hears: it groups, removes duplicates, routes to Slack or a pager, and handles silences.
level: 1, PCA: Alerting & Dashboarding

**What is the difference between a silence and an inhibition?**

A silence is made by a person, for a set time: "ignore this during tonight's upgrade". An inhibition is a standing rule: if the whole cluster is down, don't also page about each service in it.
level: 2, PCA: Alerting & Dashboarding

**What makes an alert worth waking someone up for?**

Users are affected, or will be soon, and there is something the person can do now. Alert on symptoms (errors, slowness) rather than causes (high CPU), and link a runbook. Everything else is a ticket or a dashboard.
level: 2, PCA: Alerting & Dashboarding

**What is an error budget?**

If the goal is 99.9% success, the budget is the other 0.1%: about 43 minutes a month. Alert on how fast it is being spent. Burning it at 14 times the sustainable speed for an hour is a page; slightly fast for days is a ticket.
level: 2, PCA: Observability Concepts

**What are recording rules for?**

Working out an expensive query on a schedule and storing the answer as a new series, such as `job:http_requests:rate5m`. Dashboards load faster, and alerts and graphs use one definition.
level: 2, PCA: PromQL

## Running it

**Check the rules file `alerts.yml` before loading it**

`promtool` belongs in CI. `promtool test rules` goes further, and tests that an alert fires for made-up data.
$ promtool check rules alerts.yml
level: 2, PCA: Alerting & Dashboarding

**Prometheus keeps getting OOMKilled. Where do you look?**

At the number of series. The Status → TSDB page lists the metrics and labels with the most. Usually one label has exploded; drop it with `metric_relabel_configs`, then fix the app.
level: 3, PCA: Prometheus Fundamentals

**How do you make Prometheus highly available?**

Run two identical ones scraping the same targets. Both send alerts and Alertmanager removes the duplicates. They don't share data, so for graphs without gaps add something like Thanos on top.
level: 3, PCA: Prometheus Fundamentals

**When is Prometheus the wrong tool?**

When each event matters: billing, audit trails, exact counts. It samples, estimates, and drops data when it has to. For "what happened to this one request?" use logs or traces.
level: 1, PCA: Prometheus Fundamentals
