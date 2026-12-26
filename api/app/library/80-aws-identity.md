# AWS 1: Identity, security and cost

> Accounts, IAM, keys and the bill: who can do what, and what it will cost you.

group: AWS
levels: Cloud Practitioner | Solutions Architect and CloudOps, Associate | DevOps Engineer, Professional

## Accounts

**Who is responsible for what on AWS?**

AWS secures the cloud: buildings, hardware, the hypervisor. You secure what you put in it: your data, IAM, network rules, and the operating system on EC2. The more managed the service, the less is yours: with Lambda you don't patch anything, but your code and its permissions are still on you.
level: 1, CLF-C02: Security and Compliance

**Why use several AWS accounts instead of one?**

An account is the strongest wall AWS has. A mistake or a break-in in dev can't reach production, limits are separate, and so is the bill. AWS Organizations groups them, and IAM Identity Center gives people one login for all.
level: 2, SAA-C03: Design Secure Architectures

**What should you do with a new account's root user?**

Turn on MFA, make no access keys for it, and put it away. Use it only for the few jobs that need it, such as closing the account. Daily work goes through Identity Center or a role.
level: 1, CLF-C02: Security and Compliance

**What is a Region, and what is an Availability Zone?**

A Region is a place, such as `eu-west-2` (London). An AZ is one or more separate data centres inside it, with their own power and networking, close enough for fast links. Spread across two or three AZs to survive losing one.
level: 1, CLF-C02: Cloud Technology and Services

**Which AWS services are global?**

IAM, Route 53, CloudFront and Organizations are the main ones. Nearly everything else lives in one Region, so an "empty" console often just means you are looking at the wrong Region.
level: 1, CLF-C02: Cloud Technology and Services

## IAM

**What are users, groups, roles and policies?**

- **User**: a person or program with permanent credentials.
- **Group**: users who share permissions.
- **Role**: permissions that are borrowed for a while, with temporary credentials.
- **Policy**: the JSON that says what is allowed.

Prefer roles for everything you can.
level: 1, CLF-C02: Security and Compliance

**In what order does IAM decide?**

Everything starts as denied. An `Allow` opens it. An explicit `Deny` anywhere beats every `Allow`. Service control policies and permission boundaries only set the most you could have; they never grant anything.
level: 2, SAA-C03: Design Secure Architectures

**What two policies does a role have?**

The **trust policy** says who may take on the role. The **permission policies** say what it can do once taken. "Not authorized to perform sts:AssumeRole" means the first; an AccessDenied after that means the second.
level: 2, SAA-C03: Design Secure Architectures

**See which identity your commands are running as**

The first thing to run when permissions look wrong.
$ aws sts get-caller-identity
level: 2, SOA-C03: Security and Compliance

**How should code on EC2, Lambda or EKS get its credentials?**

From a role: an instance profile on EC2, the execution role in Lambda, and EKS Pod Identity or IRSA in EKS. The SDK finds them on its own, and they change by themselves. Never put access keys in the code or the image.
level: 2, SAA-C03: Design Secure Architectures

**What is the difference between an identity policy and a resource policy?**

An identity policy is attached to a user or role: "you may do this". A resource policy is attached to the thing, such as a bucket, and names who may use it. Within one account, either can be enough. Across accounts, you need both.
level: 2, SAA-C03: Design Secure Architectures

**How do you write a least-privilege policy without guessing?**

Start small, run the thing, and add what the AccessDenied messages name. IAM Access Analyzer can write a policy from what CloudTrail saw being used. Narrow the `Resource` as well as the `Action`.
level: 3, DOP-C02: Security and Compliance

**What does `iam:PassRole` control, and why is it dangerous?**

Whether you may hand a role to a service, such as launching an EC2 instance with it. If someone can pass an admin role to an instance they control, they are an admin. Limit it to particular roles.
level: 3, DOP-C02: Security and Compliance

**What is IMDSv2, and why insist on it?**

EC2's metadata service at `169.254.169.254` hands out the instance's role credentials. Version 1 answered any simple request, so a web app tricked into fetching a URL could leak them. Version 2 needs a token from a PUT request first, which that kind of trick usually can't make.
level: 2, SOA-C03: Security and Compliance

**Service control policy or permissions boundary?**

An SCP limits a whole account, or a group of them, from AWS Organizations: even its administrators can't go past it. A permissions boundary limits one user or role, so you can let a team create roles without letting them make one stronger than themselves. Neither grants anything; they only cap what other policies grant.
level: 3, DOP-C02: Security and Compliance

**What is an external ID for, when another company assumes your role?**

It stops the "confused deputy". The company serves many customers with one AWS account, so another customer could give it *your* role's ARN. Your trust policy requires a secret-ish value that the company uses only for you (`sts:ExternalId`), so a request made on someone else's behalf fails.
level: 3, DOP-C02: Security and Compliance

## Protecting data

**What does KMS do?**

It keeps encryption keys that never leave it, and encrypts and decrypts for whoever is allowed to use them. For big data it uses envelope encryption: KMS protects a small data key, and that key encrypts the data. Every use is logged in CloudTrail.
level: 2, SAA-C03: Design Secure Architectures

**You can read the bucket but still get AccessDenied on an object. What else could it be?**

The key. If the object is encrypted with a customer-managed KMS key, you need `kms:Decrypt` on that key too, and its key policy must allow it.
level: 2, SOA-C03: Security and Compliance

**Secrets Manager or SSM Parameter Store?**

Secrets Manager can change (rotate) secrets for you and charges per secret per month. Parameter Store's standard tier is free, and `SecureString` values are encrypted with KMS. Settings and simple secrets go in Parameter Store; database passwords that should rotate go in Secrets Manager.
level: 2, SAA-C03: Design Secure Architectures

**An access key has been pushed to a public GitHub repo. What do you do, in order?**

1. Deactivate the key now, before anything else.
2. Look in CloudTrail for what it did, in **every** Region.
3. Remove anything it created, then delete the key.
4. Clean the git history last. Rewriting history first wastes the minutes that matter: bots find keys within minutes.
level: 3, DOP-C02: Incident and Event Response

## Watching

**What does CloudTrail record?**

API calls: who, what, when, and from where. Management events are kept for 90 days free. For longer, or for data events such as reading S3 objects, make a trail that writes to a bucket. It answers "who deleted that?".
level: 1, CLF-C02: Security and Compliance

**GuardDuty, Security Hub, Inspector, Config: one line each?**

- **GuardDuty**: spots suspicious behaviour in your logs.
- **Inspector**: scans EC2, images and Lambda for known vulnerabilities.
- **Config**: records settings over time and checks them against rules.
- **Security Hub**: gathers the findings in one place.
level: 1, CLF-C02: Security and Compliance

**A security group is opened to the world. How do you have it closed again without a person?**

An AWS Config rule notices the change (`restricted-ssh`, for one) and starts a Systems Manager Automation document that removes the rule. EventBridge with a small Lambda function is the other way. Send a message as well, or someone will spend an hour wondering why their change keeps vanishing.
level: 3, DOP-C02: Incident and Event Response

## Cost

**What is the first thing to set up in a new account, before building anything?**

A budget with an email alert, in AWS Budgets. It warns you; it does **not** stop the spending. Billing data also runs some hours behind, so delete what you make at the end of each session.
level: 1, CLF-C02: Billing, Pricing, and Support

**Which small things quietly cost money in a lab?**

- NAT gateways: charged by the hour, plus data.
- Load balancers and public IPv4 addresses.
- The EKS control plane.
- EBS volumes and snapshots left behind by deleted instances.
- CloudWatch logs with no expiry.
level: 2, SAA-C03: Design Cost-Optimized Architectures

**On-Demand, Savings Plan, Reserved or Spot?**

- **On-Demand**: full price, no promises.
- **Savings Plan / Reserved**: cheaper for promising one or three years.
- **Spot**: much cheaper spare capacity that can be taken back with two minutes' notice. Good for CI runners and batch jobs, wrong for a single database.
level: 1, CLF-C02: Billing, Pricing, and Support

**Where does data transfer cost money?**

Coming in from the internet is free. Going out to the internet, between Regions, and between AZs (in both directions) is charged. A chatty app spread over AZs can have a surprising bill.
level: 2, SAA-C03: Design Cost-Optimized Architectures

**How do you find out what is costing the most?**

Cost Explorer, grouped by service and then by usage type. Tag everything (project, environment, owner) and switch those on as cost allocation tags, because they only work from then on.
level: 1, CLF-C02: Billing, Pricing, and Support

**List every resource you tagged `Project=lab`, in one command**

A good check before you finish for the day. It only finds tagged things, and only in one Region.
$ aws resourcegroupstaggingapi get-resources --tag-filters Key=Project,Values=lab
level: 2, SAA-C03: Design Cost-Optimized Architectures
