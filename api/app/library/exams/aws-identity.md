? 1 | CLF-C02: Security and Compliance | You run a database on an EC2 instance. Who installs its security updates?
* You
- AWS
- AWS, if the instance has a public IP
- Whoever made the AMI
> AWS looks after the hardware and the hypervisor. With RDS it would patch the database too, in a window you pick.
? 1 | CLF-C02: Cloud Technology and Services | What protects you if a whole data centre loses power?
* Running in more than one Availability Zone
- Using a larger instance
- Running in more than one VPC in the same zone
- Turning on CloudTrail
> Zones have separate power and networks, but are close enough to replicate between. A VPC is only a network.
? 1 | CLF-C02: Billing, Pricing, and Support | A batch job can be stopped and started again at any time. Which pricing is the cheapest?
* Spot
- On-Demand
- A Savings Plan
- Dedicated Hosts
> Spot is spare capacity at a big discount, and AWS can take it back with two minutes' notice.
? 2 | SAA-C03: Design Secure Architectures | One policy allows `s3:*`. Another denies `s3:DeleteObject`. Can the user delete an object?
* No, an explicit deny always wins
- Yes, the wider rule wins
- Yes, if the allow was attached first
- Only with MFA
> Everything starts as denied, an allow opens it, and an explicit deny closes it for good.
? 2 | SAA-C03: Design Secure Architectures | Code on an EC2 instance needs to read a bucket. What is the right way?
* A role on the instance, through an instance profile
- An access key in an environment variable, set at boot
- An access key in the AMI
- Making the bucket public to the VPC
> The SDK finds the role's credentials by itself, and AWS changes them every few hours.
? 2 | SOA-C03: Security and Compliance | You may read a bucket, but one object gives AccessDenied. The bucket policy is fine. What else could it be?
* You aren't allowed to use the KMS key it is encrypted with
- The object is over 5 GB
- The bucket is in a different Availability Zone from your instance
- Versioning is turned off
> With SSE-KMS you need `kms:Decrypt` on the key as well as `s3:GetObject`.
? 2 | SAA-C03: Design Secure Architectures | A role can't be assumed, although your own policy allows `sts:AssumeRole`. Across two accounts, what is missing?
* The role's trust policy has to name you as well
- The role needs a password
- Your user needs an access key in that account
- The role has to be in the same Region
> A role has two policies: who may become it, and what it may do. Between accounts, both sides have to agree.
? 2 | SAA-C03: Design Cost-Optimized Architectures | A lab account costs $35 a month with nothing "running". Which is the likeliest cause?
* A NAT gateway, charged by the hour
- An IAM role that isn't used
- An empty VPC
- A security group that has no rules in it
> VPCs, roles and security groups are free. NAT gateways, load balancers, public IPv4 addresses, idle disks and snapshots aren't.
? 3 | DOP-C02: Incident and Event Response | An access key was pushed to a public repository two minutes ago. What comes first?
* Deactivate the key
- Remove the commit from the history
- Make the repository private
- Look in CloudTrail for what it was used for
> Bots find keys within minutes, and copies are already out. Stop it working first, then look at what was done, then tidy the history.
? 3 | DOP-C02: Security and Compliance | A developer may create roles. How do you stop them making one stronger than themselves?
* Require a permissions boundary on every role they create
- Deny `iam:PassRole` to everyone
- Put them in a group, and let only the group create roles
- Turn on MFA for the account
> With the condition `iam:PermissionsBoundary` they can only create roles that carry the boundary, and it caps what those can do.
? 3 | DOP-C02: Security and Compliance | An SCP on the account allows only `eu-west-2`. The account's administrator tries `us-east-1`. What happens?
* Denied: the SCP limits administrators too
- Allowed: AdministratorAccess includes every Region
- Allowed, and logged in CloudTrail
- Denied, unless they are the first user
> An SCP is a ceiling for the whole member account, its root user included. The management account itself isn't limited by SCPs.
? 3 | DOP-C02: Security and Compliance | Which is the cleanest way for a vendor to read your CloudWatch metrics?
* A role in your account that they assume, with an external ID
- An IAM user with an access key, sent by email
- Your own login, with read-only rights
- A public CloudWatch dashboard with a name that is hard to guess
> No secret changes hands, you can end it by deleting the role, and the external ID stops another of their customers from borrowing it.
