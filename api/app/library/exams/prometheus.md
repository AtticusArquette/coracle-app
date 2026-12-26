? 1 | PCA: Observability Concepts | A nightly backup runs for 20 seconds. Prometheus scrapes every 60. How do you get its result into Prometheus?
* The job pushes it to the Pushgateway, which Prometheus scrapes
- The job writes its result straight into Prometheus's database
- Scrape every 5 seconds
- Prometheus finds finished jobs by itself
> The job is gone before the next scrape. For batch jobs this is what the Pushgateway is for, and little else.
? 1 | PCA: Prometheus Fundamentals | `http_requests_total{path="/a"}` and `http_requests_total{path="/b"}`. How many time series is that?
* Two
- One
- One for each request
- It depends on the scrape interval
> Every different set of labels is its own series, kept and indexed separately.
? 1 | PCA: Prometheus Fundamentals | What does `up{job="api"} == 0` mean?
* Prometheus couldn't scrape that target
- The app has had no requests
- The app reported that it is unhealthy
- The job was removed from the configuration
> `up` is written by Prometheus after each scrape. A target that was removed has no `up` at all.
? 2 | PCA: PromQL | A counter has reached 1,284,551. What do you graph to see the traffic?
* `rate(http_requests_total[5m])`
- `http_requests_total`
- `avg(http_requests_total)`
- `delta(http_requests_total[5m])`
> A counter only climbs, and drops to 0 on a restart. `rate` gives the speed and allows for the reset; `delta` is for gauges.
? 2 | PCA: PromQL | Which expression gives requests per second for each status code, over all pods?
* `sum by (status) (rate(http_requests_total[5m]))`
- `rate(sum by (status) (http_requests_total)[5m])`
- `sum without (status) (rate(http_requests_total[5m]))`
- `count by (status) (http_requests_total)`
> Rate first, then sum. If you sum first, a restarted pod makes the total drop, and `rate` takes that for a reset.
? 2 | PCA: Prometheus Fundamentals | Someone adds a `user_id` label to a request metric. What is the danger?
* Each user makes new series, and memory use explodes
- The label is dropped because it isn't a string
- Queries can no longer use `rate`
- Personal data is sent to Alertmanager
> Labels need a small, known set of values. Put user ids in logs or traces.
? 2 | PCA: Alerting & Dashboarding | An alert has `for: 10m`. The problem lasts 6 minutes and goes away. What happens?
* It was pending, and nobody is told
- It fires, and resolves after 10 minutes
- It fires at once and is silenced
- It fires after 6 minutes
> `for` is how long a problem has to last before it counts. It keeps short blips from waking anyone.
? 2 | PCA: Alerting & Dashboarding | 60 pods on one node fail, and 60 messages arrive. Which part should have made one of them?
* Alertmanager, by grouping
- Prometheus, with a recording rule
- Grafana, with a dashboard variable
- node_exporter, with a filter
> Prometheus decides that something is wrong. Alertmanager decides who hears about it: grouping, inhibition, silences and routing.
? 3 | PCA: PromQL | A batch metric vanishes when the job stops, and your alert `job_errors > 0` stays quiet. What would notice?
* `absent(job_errors)`
- `job_errors == 0`
- `rate(job_errors[5m]) == 0`
- `job_errors or 0`
> A comparison with nothing gives nothing. `absent` returns 1 when there is no such series.
? 3 | PCA: PromQL | `errors_total / requests_total` returns nothing, though both have data. What is the usual reason?
* Their labels don't match
- Counters can't be divided
- The result is smaller than 1
- One has been scraped more often
> Series are paired by having exactly the same labels. Sum both sides to the same labels, or use `on (...)` or `ignoring (...)`.
? 3 | PCA: PromQL | The scrape interval is 30s. Why is `rate(x[45s])` a poor choice?
* The window often holds a single sample, and `rate` needs two
- Windows must be whole minutes
- `rate` works on windows of an hour or more
- It counts the samples at both ends of the window twice
> At least four times the interval is the usual rule, so one missed scrape leaves no gap.
? 3 | PCA: Prometheus Fundamentals | How do you usually make Prometheus highly available?
* Run two identical servers that scrape the same targets
- Run two that share one disk
- Run one server that writes, with a read replica behind it
- Put its database on RDS
> Each collects everything for itself, and Alertmanager removes the duplicate alerts. Thanos or Mimir add a joined view and long storage.
