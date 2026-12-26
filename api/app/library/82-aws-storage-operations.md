# AWS 3: Storage, data and operations

> S3, EBS, databases, monitoring, messaging and recovery: keeping data safe and knowing when it isn't.

group: AWS
levels: Cloud Practitioner | Solutions Architect and CloudOps, Associate | DevOps Engineer, Professional

## S3

**Is S3 a file system?**

No. It stores whole objects under keys, and folders are only a naming habit with `/`. You can't append to an ordinary object or edit part of one; you replace it. Reads after a write are strongly consistent.
level: 1, CLF-C02: Cloud Technology and Services

**What does S3's "11 nines" promise, and what doesn't it?**

Durability: it won't lose your object to failing hardware. It isn't availability, and it doesn't protect you from yourself. A delete is stored just as durably. For that you need versioning and backups.
level: 1, CLF-C02: Cloud Technology and Services

**What happens when you delete an object in a versioned bucket?**

It gets a delete marker and disappears from view; the old versions remain, and you still pay for them. Remove the marker to get it back. Add a lifecycle rule to expire old versions.
level: 2, SOA-C03: Reliability and Business Continuity

**How do you make sure a bucket is never public?**

Block Public Access, at the account level. It is on by default for new buckets, and it beats any bucket policy or ACL. To share files, use CloudFront or presigned URLs.
level: 2, SAA-C03: Design Secure Architectures

**What is a presigned URL?**

A link that carries your permission for one action on one object until it expires. It lets a browser upload straight to S3 without any credentials. It stops working early if the credentials that signed it expire.
level: 2, SAA-C03: Design Secure Architectures

**Copy the folder `site` to the bucket `my-bucket`, sending only what changed**

Add `--delete` to remove files from the bucket that are gone locally. Try that with `--dryrun` first.
$ aws s3 sync site s3://my-bucket
$ aws s3 sync ./site s3://my-bucket
$ aws s3 sync site/ s3://my-bucket/
$ aws s3 sync site s3://my-bucket/
level: 2, SOA-C03: Deployment, Provisioning, and Automation

**Which S3 storage class for which data?**

- **Standard**: used often.
- **Intelligent-Tiering**: you don't know. It moves objects for you.
- **Standard-IA**: rarely read, but needed at once. There is a fee to read.
- **Glacier** classes: archives. Deep Archive takes hours to restore.

Colder classes have minimum storage times, so don't use them for files you soon delete.
level: 1, CLF-C02: Cloud Technology and Services

**Why does a rule for `arn:aws:s3:::my-bucket` not let you read its objects?**

That is the bucket itself, which is right for `s3:ListBucket`. Objects need `arn:aws:s3:::my-bucket/*`, with `s3:GetObject`. Most policies need both lines.
level: 2, SAA-C03: Design Secure Architectures

## Disks

**EBS, EFS or instance store?**

- **EBS**: a disk for one instance, in one AZ. Survives a stop.
- **EFS**: a shared NFS file system across AZs. Grows by itself, and costs more per gigabyte.
- **Instance store**: disks inside the host. Very fast, and gone when the instance stops.
level: 1, CLF-C02: Cloud Technology and Services

**How do you move an EBS volume to another AZ?**

You can't move it directly. Take a snapshot (snapshots belong to the Region) and create a volume from it in the other AZ. Snapshots are incremental: after the first, each stores only the blocks that changed.
level: 2, SOA-C03: Reliability and Business Continuity

**Why is `gp3` usually better than `gp2`?**

`gp3` gives you 3,000 IOPS whatever its size, costs less per gigabyte, and lets you buy speed separately from space. With `gp2`, speed depended on size, so people paid for big empty disks.
level: 2, SAA-C03: Design Cost-Optimized Architectures

**You enlarged an EBS volume, but the server still shows the old size. Why?**

The disk is bigger; the partition and file system aren't yet. Run `growpart`, then `resize2fs` (ext4) or `xfs_growfs` (XFS). No reboot needed.
level: 2, SOA-C03: Monitoring, Logging and Performance

## Databases

**RDS Multi-AZ or a read replica?**

Multi-AZ is for **staying up**: a standby copied in step, with automatic failover. The classic standby can't be read from. A read replica is for **reading more**: it is copied a little behind, and can be promoted by hand.
level: 2, SAA-C03: Design Resilient Architectures

**What does RDS look after, and what is still yours?**

RDS: the server, patching, backups, failover. You: the schema, queries, indexes, who can connect, how long to keep backups, and choosing the maintenance window. You get no shell on the machine.
level: 1, CLF-C02: Cloud Technology and Services

**How do you restore an RDS database to 10 minutes ago?**

Point-in-time recovery, from automated backups and the transaction logs. It always makes a **new** instance with a new address, so plan how the app gets switched over. The latest point is normally within the last five minutes.
level: 2, SOA-C03: Reliability and Business Continuity

**When does DynamoDB fit, and when doesn't it?**

It fits when you know your queries beforehand and look things up by key, at any scale. It doesn't fit joins, ad-hoc questions and reports. Pick a partition key with many evenly used values, or one hot key is throttled while the rest sits idle.
level: 2, SAA-C03: Design High-Performing Architectures

**What is ElastiCache for?**

Keeping answers in memory (Valkey, Redis or Memcached) so the database isn't asked the same thing repeatedly. The difficult part is knowing when to throw an answer away. The app must still work, more slowly, when the cache is empty.
level: 1, CLF-C02: Cloud Technology and Services

## Monitoring

**What does CloudWatch not collect from EC2 by default?**

Memory and disk space. AWS sees the machine from outside, so it knows CPU, network and disk traffic. Install the CloudWatch agent for what is inside. Basic metrics come every five minutes, detailed ones every minute.
level: 2, SOA-C03: Monitoring, Logging and Performance

**Follow the CloudWatch log group `/aws/lambda/api` live**

$ aws logs tail /aws/lambda/api --follow
$ aws logs tail --follow /aws/lambda/api
level: 2, SOA-C03: Monitoring, Logging and Performance

**What should you change on every new log group?**

Its retention. By default, logs are kept for ever and you pay for ever. Set 14 or 30 days, and send anything needed for longer to S3.
level: 2, SOA-C03: Monitoring, Logging and Performance

**CloudWatch, CloudTrail or Config: which answers which question?**

- "Is it slow or broken?": **CloudWatch** (metrics and logs).
- "Who did that?": **CloudTrail** (API calls).
- "What did it look like last Tuesday?": **Config** (settings over time).
level: 1, CLF-C02: Security and Compliance

**What is EventBridge used for?**

Reacting to events and running things on a schedule. "An instance changed state" or "every night at 2" can start a Lambda, a queue or a workflow. EventBridge Scheduler is the modern replacement for a cron box.
level: 3, DOP-C02: Incident and Event Response

**How do you make one alert out of five alarms that always fire together?**

A composite alarm: it has a rule over other alarms, such as `ALARM(HighLatency) AND ALARM(High5xx)`, and only it notifies anyone. The five underneath still show what is wrong. One page per incident gets read; five get muted.
level: 3, DOP-C02: Monitoring and Logging

## Messaging

**SQS or SNS?**

SQS is a queue: messages wait until one consumer takes each. SNS is a broadcast: every subscriber gets a copy at once, and nothing is kept. Use them together (SNS to several queues) so each consumer has its own copy and works at its own speed.
level: 2, SAA-C03: Design Resilient Architectures

**What is the visibility timeout in SQS?**

When a consumer takes a message it is hidden, not deleted. If it isn't deleted in time, it comes back for someone else. Set the timeout longer than the work takes, or jobs get done twice.
level: 2, SAA-C03: Design Resilient Architectures

**What is a dead-letter queue?**

Where a message goes after failing a set number of times. Without one, a bad message comes round and round for days. Put an alarm on its length: anything in there needs a person.
level: 2, SAA-C03: Design Resilient Architectures

**Why must a queue consumer be idempotent?**

Standard queues deliver **at least** once, so the same message can arrive twice, and in a different order. Doing the work twice must be harmless, for example by recording each message's ID when it is done.
level: 3, DOP-C02: Resilient Cloud Solutions

## Resilience and delivery

**What do RTO and RPO mean?**

- **RTO**: how long you can be down.
- **RPO**: how much recent data you can lose.

Nightly backups mean an RPO of up to 24 hours. Ask the business for both figures before choosing a design.
level: 2, SAA-C03: Design Resilient Architectures

**Put the four disaster recovery strategies in order, cheapest first**

1. **Backup and restore**: hours.
2. **Pilot light**: data copied live, servers off.
3. **Warm standby**: a small running copy.
4. **Active/active**: full service in two places.
level: 2, SAA-C03: Design Resilient Architectures

**What makes a backup trustworthy?**

You have restored from it, recently, and timed it. It should also be in another account, or locked against deletion, because ransomware and a stolen admin key both go for backups first. AWS Backup's Vault Lock does the locking.
level: 3, DOP-C02: Resilient Cloud Solutions

**What are the pillars of the Well-Architected Framework?**

Operational excellence, security, reliability, performance efficiency, cost optimisation and sustainability. It is most useful as a list of questions to ask of a design, not a score.
level: 1, CLF-C02: Cloud Concepts

**CloudFormation, CDK or Terraform?**

CloudFormation is AWS's own: YAML or JSON, state kept by AWS, rolls back when a change fails. CDK writes CloudFormation from TypeScript or Python. Terraform works across many providers, keeps its own state, and doesn't roll back.
level: 3, DOP-C02: Configuration Management and IaC

**Someone changed a CloudFormation resource by hand. How do you find out what?**

Run drift detection on the stack: it compares each resource with the template and lists the properties that differ. Then either update the template to match, or update the stack to put it back. Terraform tells you the same thing on the next plan.
level: 3, DOP-C02: Configuration Management and IaC
