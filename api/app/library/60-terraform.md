# Terraform

> Infrastructure as code: state, plans, modules, and what to do when they disagree.

group: Platform
levels: Associate (004) | Infrastructure Engineer Professional | Authoring and Operations Advanced

## Core ideas

**What does Terraform compare when it plans?**

Three things: your configuration (what you want), the state (what it made last time), and the real infrastructure, read during the refresh. The plan is the set of changes that brings the last in line with the first.
level: 1, Associate 3d: Generate and review a plan

**What is the state file for?**

It maps `aws_s3_bucket.logs` in your code to a real bucket's ID, and remembers its attributes. Without it, Terraform would think nothing exists and try to make everything again.
level: 1, Associate 2d: How Terraform uses state

**Prepare a new working folder**

It downloads the providers and modules and sets up the backend. Run it again after changing any of those.
$ terraform init
level: 1, Associate 3b: Initialize a working directory

**Preview changes and save the plan to `tfplan`**

Then `terraform apply tfplan` makes exactly those changes, with no second prompt. In CI, this is how what you reviewed is what you get.
$ terraform plan -out=tfplan
$ terraform plan -out tfplan
level: 1, Associate 3d: Generate and review a plan

**What do `+`, `-`, `~` and `-/+` mean in a plan?**

Create, destroy, change in place, and **replace** (destroy, then create). `-/+` on a database is the one to stop for; look for the attribute marked `forces replacement`. `+/-` creates the new one first.
level: 1, Associate 3d: Generate and review a plan

**Which commands belong in every pull request check?**

`terraform fmt -check`, `terraform validate`, a linter or scanner such as `tflint` or Checkov, and `terraform plan` with the result posted on the PR. `validate` checks the code alone; only `plan` compares it with the real account.
level: 2, Professional 4a: CI/CD pipelines

**What is `.terraform.lock.hcl`, and should you commit it?**

Yes. It records the exact provider versions and their checksums, so everyone and CI use the same. `terraform init -upgrade` moves them on. The `.terraform/` folder is not committed.
level: 1, Associate 2a: Install and version providers

**What does the version constraint `~> 6.2` allow?**

6.2 and any later 6.x, but not 7.0. Written `~> 6.2.0`, it allows only 6.2.x. The rule: only the last number given may go up.
level: 1, Associate 2a: Install and version providers

## Language

**Variable, local or output?**

- `variable`: an input that the caller sets.
- `locals`: a name for something you work out inside.
- `output`: a value handed back to the caller, or printed at the end.
level: 1, Associate 4c: Variables and outputs

**`count` or `for_each`?**

`count` numbers the copies: remove the first of three and the other two shift up, so they are replaced or changed. `for_each` names each copy by its key, so removing one touches only that one. Keep `count` for "one or none": `count = var.enabled ? 1 : 0`.
level: 2, Professional 1d: Resources created with for_each

**What is the difference between a `resource` and a `data` source?**

A resource is something Terraform creates and owns. A data source only looks something up, such as the newest Ubuntu AMI or a VPC another team made.
level: 1, Associate 4a: resource and data blocks

**When do you need `depends_on`?**

Only when nothing in the code shows the link. Referring to `aws_vpc.main.id` already makes the order right. A typical real need: an instance that uses an IAM policy at boot but never mentions it.
level: 1, Associate 4f: Resource dependencies

**What do the `lifecycle` settings do?**

- `create_before_destroy`: make the replacement first.
- `prevent_destroy`: a plan that would destroy it fails.
- `ignore_changes`: leave these attributes alone, because something else (an autoscaler, say) changes them.
level: 3, Advanced 2d: Meta-arguments

**In what order do variable values win?**

Last one wins: defaults, then `TF_VAR_name` environment variables, then `terraform.tfvars`, then `*.auto.tfvars`, then `-var` and `-var-file` on the command line.
level: 2, Professional 4d: Variables with .tfvars

**Does `sensitive = true` keep a password out of the state?**

No. It only hides it from the output. The value is still in the state as plain text, so protect the state like a secret. Ephemeral values and write-only arguments (Terraform 1.10 and 1.11 onwards) do stay out.
level: 1, Associate 4h: Managing sensitive data

**How do you write one block several times inside a resource?**

A `dynamic` block, which loops over a collection, for example to make several `ingress` rules. Use it sparingly: ten written-out lines are often easier to read.
level: 2, Professional 1f: Advanced configurations

## State

**Why keep state in S3 rather than on your laptop?**

So a team and CI share one copy, a dead laptop doesn't lose it, versioning lets you go back, and locking stops two people applying at once. Turn on encryption too, because state holds secrets.
level: 1, Associate 6c: Remote state

**How does the S3 backend lock the state?**

`use_lockfile = true` puts a small `.tflock` object next to the state, using S3's conditional writes. It replaced the older method, which needed a DynamoDB table and is now deprecated.
level: 1, Associate 6b: State locking

**A crashed run left the state locked. What do you do?**

First make sure nobody really is applying. Then use the lock's ID from the error message.
$ terraform force-unlock LOCK_ID
level: 2, Professional 3g: Troubleshoot deployment issues

**List everything in the state**

$ terraform state list
level: 1, Associate 7b: Use the CLI to inspect state

**You renamed a resource in code, and the plan wants to destroy and recreate it. How do you avoid that?**

Add a `moved` block with `from = aws_s3_bucket.a` and `to = aws_s3_bucket.b`. It is reviewed in the PR and works for everyone who uses the module. `terraform state mv` does the same by hand, once, in one state.
level: 3, Advanced 4c: Refactor modules

**How do you bring an existing bucket under Terraform?**

Write an `import` block with the resource's address and the bucket's name, then plan. `terraform plan -generate-config-out=generated.tf` writes a first draft of the code. Carry on until the plan shows no changes.
level: 1, Associate 7a: Import existing infrastructure

**How do you stop managing something without deleting it?**

A `removed` block with `lifecycle { destroy = false }`, or `terraform state rm ADDRESS`. Deleting the code alone makes Terraform destroy the real thing.
level: 3, Advanced 1e: Manage state

**What is drift, and how do you find it?**

Reality has changed outside Terraform, usually by hand in the console. `terraform plan -detailed-exitcode` on a schedule exits 2 when there are differences. Then either put the change into the code, or apply to undo it.
level: 1, Associate 6d: Resource drift and state

**The apply failed halfway. What state are you in?**

What was finished is there and recorded in the state; the rest isn't. There is no rollback. Fix the cause and apply again: it picks up where it stopped.
level: 2, Professional 3g: Troubleshoot deployment issues

## Modules and layout

**What makes something a module?**

Any folder of `.tf` files. The one you run in is the root module. Others are called with a `module` block, given inputs, and give back outputs. Pin the version of any you didn't write.
level: 1, Associate 5c: Use modules in configuration

**How should you separate dev and production?**

Separate folders or repos, each with its own state, and ideally separate AWS accounts, all calling the same modules. A mistake in dev then can't reach production's state. CLI workspaces share one backend and set of credentials, so they suit short-lived copies, not production.
level: 2, Professional 3f: Multiple environments

**What are the risks of one huge state file?**

Every plan refreshes everything, so it is slow. One lock blocks the whole team. One mistake can touch everything. Split by how often things change and by who owns them: network, cluster, apps.
level: 2, Professional 3a: Manage and scale projects

**How does one configuration use another's outputs?**

A `terraform_remote_state` data source, which needs read access to that whole state. More loosely coupled: publish the values to SSM Parameter Store, or look the resource up by its tags.
level: 3, Advanced 3d: Share data across configurations

## In practice

**Why shouldn't you use `-target` as a habit?**

It applies part of the graph and ignores the rest, so state and code drift apart. It is for getting out of trouble. If you always need it, the state is too big.
level: 3, Advanced 1b: terraform plan and its options

**Force one server to be rebuilt on the next apply**

It replaces the old `terraform taint`, and shows you the effect in the plan first.
$ terraform apply -replace=aws_instance.web
$ terraform apply -replace="aws_instance.web"
$ terraform plan -replace=aws_instance.web
level: 3, Advanced 1c: terraform apply and its options

**How should GitHub Actions log in to AWS to run Terraform?**

With OIDC. GitHub issues a short-lived token, and an IAM role trusts it for that one repository and branch. No access keys are stored anywhere. Use a read-only role for plans on pull requests and a stronger one for applies on main.
level: 2, Professional 5c: Secure CI/CD identities

**How can you test Terraform code?**

`terraform test` runs `.tftest.hcl` files, against real infrastructure or with mocked providers. Below that come `validate` and the scanners; above it, applying to a throwaway account.
level: 2, Professional 6d: Unit tests for modules

**Tear everything down**

Look at the plan first with `terraform plan -destroy`. S3 buckets with objects in them refuse to go unless `force_destroy` was set and applied beforehand.
$ terraform destroy
level: 1, Associate 3f: Destroy infrastructure

**What is OpenTofu?**

A fork of Terraform, made after HashiCorp changed the licence in 2023, and run by the Linux Foundation. The commands and most of the code are the same (`tofu plan`), though each now has features the other lacks.
level: 1, Not in the exam spec

**Why does a security group sometimes refuse to be deleted, hanging the destroy?**

Something still uses it, usually a network interface Terraform doesn't know about, such as one belonging to a load balancer that Kubernetes made. Delete the Kubernetes Services and Ingresses first, then destroy the cluster.
level: 3, Not in the exam spec
