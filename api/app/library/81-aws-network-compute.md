# AWS 2: Networking and compute

> VPCs, EC2, load balancers, containers and Lambda: where things run, and how traffic gets to them.

group: AWS
levels: Cloud Practitioner | Solutions Architect and CloudOps, Associate | DevOps Engineer, Professional

## VPC

**What makes a subnet public?**

Its route table sends `0.0.0.0/0` to an internet gateway. That is all; "public" isn't a setting. An instance in it also needs a public IP to be reached.
level: 1, CLF-C02: Cloud Technology and Services

**How does something in a private subnet reach the internet?**

Through a NAT gateway that sits in a **public** subnet, with the private route table sending `0.0.0.0/0` to it. Connections go out only. It is charged by the hour and by the gigabyte.
level: 2, SAA-C03: Design Secure Architectures

**Is a subnet spread over Availability Zones?**

No, a subnet lives in exactly one AZ. The VPC spans them all. That is why a typical layout has a public and a private subnet in each of three AZs.
level: 2, SAA-C03: Design Resilient Architectures

**How many usable addresses are there in a /24 subnet on AWS?**

251. A /24 has 256, and AWS keeps five in every subnet: the first four and the last. The smallest subnet allowed is a /28, which leaves 11.
level: 2, SOA-C03: Networking and Content Delivery

**Security group or network ACL?**

- **Security group**: on the instance's network interface, **stateful** (replies are allowed automatically), only has allow rules.
- **Network ACL**: on the subnet, **stateless** (you must allow the replies too), has allow and deny rules, read in number order.

Do the real work in security groups.
level: 1, CLF-C02: Security and Compliance

**Why let one security group refer to another, instead of an IP range?**

"The database accepts 5432 from the app's group" stays true however many app servers there are and whatever their addresses. Instances that join the app group get in, and nothing else does.
level: 2, SAA-C03: Design Secure Architectures

**How can private instances reach S3 without a NAT gateway?**

A gateway VPC endpoint for S3 (DynamoDB has one too). It is an entry in the route table and it is free. Most other services use interface endpoints, which are network interfaces and cost money by the hour.
level: 2, SAA-C03: Design Cost-Optimized Architectures

**VPC peering or Transit Gateway?**

Peering links two VPCs directly and isn't transitive: if A peers with B and B with C, A still can't reach C. A Transit Gateway is a hub that many VPCs and VPNs plug into. In either case, address ranges mustn't overlap.
level: 2, SAA-C03: Design High-Performing Architectures

**A connection to an instance times out. What do you check?**

A timeout means packets are being dropped, so, in order: the security group's inbound rule, the route table, whether there is a public IP, the network ACL in both directions, and then a firewall on the host. "Connection refused" is different: you got there, and nothing is listening.
level: 2, SOA-C03: Networking and Content Delivery

**What do VPC Flow Logs show?**

Who talked to whom, on which port, and whether it was ACCEPT or REJECT. Not the contents. They are the quickest proof that a security group is what is blocking you.
level: 2, SOA-C03: Networking and Content Delivery

## EC2

**What does the name `m7g.large` tell you?**

`m`: general purpose. `7`: seventh generation. `g`: Graviton (ARM) processor. `large`: the size. Other families: `c` for compute, `r` for memory, `t` for burstable, `g` and `p` for GPUs.
level: 1, CLF-C02: Cloud Technology and Services

**Your `t3` instance was fast and is now slow. Why?**

It may have run out of CPU credits. Burstable types earn credits while quiet and spend them when busy. In `unlimited` mode, the default for `t3`, it isn't slowed but you pay extra. Look at the `CPUCreditBalance` metric.
level: 2, SOA-C03: Monitoring, Logging and Performance

**How should you get a shell on an instance with no SSH port open?**

Session Manager. The instance needs the SSM agent, a role with `AmazonSSMManagedInstanceCore`, and a way out to the SSM service. No keys, no inbound rule, and every session is logged.
$ aws ssm start-session --target i-0abc123
$ aws ssm start-session --target INSTANCE_ID
level: 2, SOA-C03: Security and Compliance

**What is user data?**

A script that runs as root at first boot, through cloud-init. When it goes wrong, look at `/var/log/cloud-init-output.log`. Don't put secrets in it, because anything on the instance can read it.
level: 2, SOA-C03: Deployment, Provisioning, and Automation

**What happens to an instance's data when you stop it? And when you terminate it?**

Stop: EBS volumes stay, instance store is lost, and the public IP usually changes. Terminate: the root volume is deleted too by default, while extra volumes stay behind and go on costing money.
level: 2, SOA-C03: Reliability and Business Continuity

**What does an Auto Scaling group give you, even with a size of one?**

Self-repair. If the instance fails its health check or its AZ goes down, a new one is launched from the launch template. Use ELB health checks as well as EC2's, or an instance that is running but has a dead app stays in service.
level: 2, SAA-C03: Design Resilient Architectures

**How do you roll a new AMI out to an Auto Scaling group without downtime?**

Make a new launch template version, then start an instance refresh. It replaces instances in batches, waits for each to be healthy, and keeps the share you set (say 90%) in service. Checkpoints let it pause part-way, and it can roll back on a CloudWatch alarm.
level: 3, DOP-C02: SDLC Automation

**What is an Auto Scaling lifecycle hook for?**

It holds an instance in a waiting state as it starts or stops, so something can happen first: install and register on the way in, or drain connections and save logs on the way out. The hook waits until you call `complete-lifecycle-action`, or until it times out.
level: 3, DOP-C02: Resilient Cloud Solutions

## Load balancers and DNS

**ALB or NLB?**

- **Application Load Balancer**: understands HTTP, and routes by host and path. For web apps and APIs.
- **Network Load Balancer**: TCP and UDP, very fast, with a fixed IP per AZ. For anything that isn't HTTP, or when clients need set addresses.
level: 2, SAA-C03: Design High-Performing Architectures

**The load balancer returns 502, 503 or 504. What does each suggest?**

- `502`: the target answered badly or closed the connection. The app crashed, or its keep-alive is shorter than the load balancer's.
- `503`: no healthy targets.
- `504`: the target took too long.
level: 3, DOP-C02: Incident and Event Response

**Targets are `unhealthy` but the app works from your laptop. What do you check?**

That the target's security group lets the load balancer's group in on the health check port, and that the health check path returns 200 rather than a redirect to a login page.
level: 2, SOA-C03: Networking and Content Delivery

**What is a Route 53 alias record?**

A record that points at an AWS resource, such as a load balancer, by name. Unlike a CNAME it works at the top of a domain (`example.com`), and queries to it are free.
level: 2, SOA-C03: Networking and Content Delivery

## Containers and serverless

**ECS or EKS?**

ECS is AWS's own scheduler: simpler, nothing to pay for the control plane, tied to AWS. EKS is managed Kubernetes: more to learn, an hourly charge per cluster, but standard tools and skills that move with you. Either can run on EC2 or Fargate.
level: 1, CLF-C02: Cloud Technology and Services

**What is Fargate?**

Containers without servers to manage. You ask for CPU and memory per task or pod and pay for that. Each unit costs more than EC2, there are no DaemonSets on EKS Fargate, and no GPUs.
level: 1, CLF-C02: Cloud Technology and Services

**What does AWS look after in EKS, and what do you?**

AWS: the control plane, meaning the API server and etcd across several AZs. You: nodes (unless you use Auto Mode or Fargate), add-ons, upgrades, and everything you deploy. Kubernetes versions leave standard support after 14 months, and the hourly price then goes up.
level: 2, SAA-C03: Design Resilient Architectures

**Point `kubectl` at the EKS cluster `lab` in `eu-west-2`**

It adds an entry to your kubeconfig. "You must be logged in to the server" usually means that your IAM identity has no access entry in the cluster.
$ aws eks update-kubeconfig --name lab --region eu-west-2
$ aws eks update-kubeconfig --region eu-west-2 --name lab
level: 3, Not in the exam spec

**How does a pod in EKS get an IP address, and what goes wrong?**

By default the VPC CNI gives every pod a real address from your subnet. Small subnets run out, and pods stick in `ContainerCreating`. Use bigger subnets, a secondary range, or prefix delegation. Small instance types also limit the number of pods.
level: 3, Not in the exam spec

**What are Lambda's main limits?**

15 minutes per run, 10 GB of memory at most, and CPU that grows with the memory you choose. 1,000 running at once per Region by default. If a job doesn't fit, use Fargate or AWS Batch.
level: 2, SAA-C03: Design High-Performing Architectures

**What is a cold start?**

The extra time when Lambda has to start a new environment: fetch the code, start the runtime, run your set-up. Smaller packages and more memory help. Provisioned concurrency avoids it, at a price. Create clients outside the handler, so warm runs reuse them.
level: 2, SAA-C03: Design High-Performing Architectures

**Blue/green or canary, on Lambda or ECS?**

Blue/green starts the new version beside the old and switches all the traffic at once, so going back is instant. Canary sends a small share first, say 10% for five minutes, and stops if an alarm fires, so fewer people meet a bad release. For Lambda this is a weighted alias; for ECS, two target groups behind the load balancer.
level: 3, DOP-C02: SDLC Automation
