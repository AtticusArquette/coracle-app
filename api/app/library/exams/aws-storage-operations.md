? 1 | CLF-C02: Cloud Technology and Services | Three servers in different zones need the same shared folder. Which service?
* EFS
- EBS
- Instance store
- S3 Glacier
> EBS lives in one zone and normally attaches to one instance. EFS is a network file system for many.
? 1 | CLF-C02: Cloud Technology and Services | What does S3's eleven nines of durability promise?
* Your objects are very unlikely to be lost
- S3 is available 99.999999999% of the time
- Deleted objects can be recovered
- Downloads always succeed
> Durability is about losing data, not about being reachable. It doesn't protect you from your own delete: that is versioning.
? 1 | CLF-C02: Security and Compliance | Which service answers "who deleted this bucket?"
* CloudTrail
- CloudWatch
- Config
- Trusted Advisor
> CloudTrail records API calls and who made them. CloudWatch holds metrics and logs, and Config what a resource looked like over time.
? 2 | SAA-C03: Design Resilient Architectures | Reports slow down your production database. What helps?
* A read replica for the reports
- Multi-AZ with one standby
- More backups
- A longer window for the backups
> The standby of an ordinary Multi-AZ instance can't be read; it only waits to take over. A replica can.
? 2 | SOA-C03: Reliability and Business Continuity | Someone ran a bad `DELETE` at 14:05. How do you get the RDS data back?
* Restore to 14:04, which makes a new instance
- Fail over to the Multi-AZ standby, which still has it
- Roll the instance back in place
- Restart it in recovery mode
> The standby copied the delete straight away. A point-in-time restore always makes a new instance, so plan for a new address.
? 2 | SAA-C03: Design Resilient Architectures | A worker takes 90 seconds for a message, and messages are handled twice. The queue's visibility timeout is 30 seconds. What do you change?
* Make the timeout longer than the work
- Make the queue FIFO
- Turn on long polling
- Shorten the message retention period
> After 30 seconds the message shows up again, and another worker takes it. The worker should cope with a repeat all the same.
? 2 | SOA-C03: Monitoring, Logging and Performance | You want an alarm when an EC2 instance's disk is nearly full. What do you need first?
* The CloudWatch agent on the instance
- Detailed monitoring, with one-minute metrics
- A CloudTrail trail
- An EBS snapshot
> AWS sees the machine from outside. Disk space and memory are inside, so something in there has to report them.
? 2 | SAA-C03: Design Secure Architectures | A user should download one private file from S3 in the next ten minutes, without an AWS account. What do you give them?
* A presigned URL
- A public bucket policy
- An IAM user
- The object's ARN
> It carries the rights of whoever signed it, for that object only, until it expires.
? 3 | DOP-C02: Resilient Cloud Solutions | Why must a consumer of a standard SQS queue be idempotent?
* The same message can be delivered more than once
- Messages can arrive empty
- SQS may split a large message into several smaller ones
- A message is deleted as soon as it is read
> Standard queues deliver at least once. Handling a repeat has to leave the same result, for example by remembering the ids that are done.
? 3 | DOP-C02: Resilient Cloud Solutions | The business accepts losing 15 minutes of data, and being down for 4 hours. Which is which?
* RPO is 15 minutes, RTO is 4 hours
- RTO is 15 minutes, RPO is 4 hours
- Both are the RTO
- Both are the RPO
> The point you go back to is the RPO; the time to be running again is the RTO. Together they decide how much to spend.
? 3 | DOP-C02: Resilient Cloud Solutions | Backups have succeeded every night for a year. What shows that you can recover?
* A restore, done and timed
- The green ticks in AWS Backup
- A second copy in another Region
- Encrypted snapshots
> A backup that has never been restored is only a hope. Do it on a schedule, and check the data as well.
? 3 | DOP-C02: Configuration Management and IaC | A CloudFormation change would replace a production database. Where do you see that before it happens?
* In a change set
- In drift detection
- In the stack's outputs
- In the CloudTrail log
> A change set lists every change and whether it means replacement, like `terraform plan`. Drift detection compares with what is there already.
