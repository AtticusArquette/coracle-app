? 1 | CLF-C02: Cloud Technology and Services | What makes a subnet public?
* A route to an internet gateway
- A tick box called "public"
- A security group that allows 0.0.0.0/0
- A CIDR range outside 10.0.0.0/8
> An instance in it also needs a public IP, and a security group that lets the traffic in.
? 1 | CLF-C02: Cloud Technology and Services | You want to run containers without looking after any servers. What do you pick?
* Fargate
- EC2 with an ECS agent
- Auto Scaling
- Elastic IP
> Fargate runs ECS or EKS workloads on machines you never see. You pay for the CPU and memory they ask for.
? 1 | CLF-C02: Security and Compliance | Which of these is true of a security group?
* It is stateful, so replies are let through by themselves
- It can hold deny rules
- It protects a whole subnet
- It needs an outgoing rule for the reply to every request
> Network ACLs are the opposite: per subnet, stateless, and with deny rules.
? 2 | SAA-C03: Design Cost-Optimized Architectures | Private instances download terabytes from S3 through a NAT gateway. How do you cut the bill?
* Add a gateway endpoint for S3
- Move to a bigger NAT gateway
- Give each instance a public IP
- Use VPC peering with S3
> NAT charges for every gigabyte. The S3 gateway endpoint is free, and keeps the traffic on AWS's network.
? 2 | SOA-C03: Networking and Content Delivery | A connection to your instance hangs and then times out. A colleague's gets "connection refused". What does the difference tell you?
* Yours is dropped on the way; theirs reached the machine, but nothing was listening
- Yours has a wrong password; theirs a wrong user
- Both mean that the security group is closed
- Yours reached the machine, which was too busy; theirs was dropped by the security group
> Security groups drop packets silently, which looks like a timeout. A refusal is an answer from the machine itself.
? 2 | SAA-C03: Design Resilient Architectures | An app runs on one instance and may be down for five minutes, but must come back by itself. What is the simplest answer?
* An Auto Scaling group with a minimum and maximum of 1
- A second instance in another Region, switched on by hand
- A larger instance type
- A daily AMI
> If it fails its health check, the group replaces it, in another zone if need be. The data must live elsewhere, of course.
? 2 | SAA-C03: Design High-Performing Architectures | You need to send `/api` to one service and `/` to another. Which load balancer?
* Application Load Balancer
- Network Load Balancer
- Gateway Load Balancer
- Classic or Gateway Load Balancer, either one
> Only the ALB reads HTTP and can choose by path or host. The NLB works with TCP and UDP, and gives you fixed IP addresses.
? 2 | SOA-C03: Networking and Content Delivery | Why can't you point `example.com` itself at a load balancer with a CNAME?
* DNS doesn't allow a CNAME at the top of a domain
- Load balancers have no DNS name
- Route 53 only allows CNAMEs for names outside AWS
- CNAMEs can't point outside your account
> A Route 53 alias record is made for this. It answers with the addresses directly, and the queries are free.
? 3 | DOP-C02: Incident and Event Response | An ALB returns 504, while the targets are healthy. What does that point to?
* The app took longer than the load balancer's idle timeout
- No targets are registered
- The certificate has expired
- The target closed the connection with a broken answer
> 504 is slow, 502 is a broken or closed answer, and 503 is nobody to ask. Look at slow requests and database calls.
? 3 | Not in the exam spec | New pods in EKS stay in ContainerCreating with "failed to assign an IP address". The nodes have spare CPU. Why?
* The subnet, or the node's network interfaces, have run out of addresses
- The cluster's certificate has expired
- CoreDNS has too few replicas to hand out an address to each new pod
- The security group blocks port 443
> With the VPC CNI each pod takes a real address. Larger subnets, a second CIDR range or prefix delegation help.
? 3 | DOP-C02: SDLC Automation | You want 10% of Lambda traffic on the new version for five minutes, and an automatic way back. What does it?
* A weighted alias, moved by CodeDeploy, with a CloudWatch alarm
- Two functions behind Route 53, changed by hand
- A reserved concurrency limit for the new version, raised step by step
- Publishing the version twice
> CodeDeploy has ready-made canary and linear settings for this. If the alarm fires, the alias goes back.
? 3 | DOP-C02: Resilient Cloud Solutions | Instances are terminated by scaling before their logs are uploaded. What do you add?
* A termination lifecycle hook
- A longer health check period
- Termination protection on each instance
- A larger minimum size
> The hook holds the instance while the upload runs. Better still, send logs away as they are written.
