? 1 | Associate 3d: Generate and review a plan | A plan shows `-/+ aws_db_instance.main (forces replacement)`. What will apply do?
* Destroy the database and create a new one
- Change it in place
- Create a second one and keep both running
- Only read it again
> Look for "forces replacement" before you approve: for a database this means losing the data. `~` would have been a change in place.
? 1 | Associate 2d: How Terraform uses state | What is the state file for?
* Linking the resources in your code to the real ones
- Recording who ran each apply
- Caching provider downloads
- Storing every earlier version of your code
> Without it Terraform doesn't know that `aws_instance.web` is `i-0abc...`, and would make another.
? 1 | Associate 4h: Managing sensitive data | A variable has `sensitive = true`. Where can its value still be read?
* In the state file
- In the output of the plan
- In the output of apply
- Nowhere
> `sensitive` only hides it on screen. Protect the state like a password: encrypted, with few readers.
? 1 | Associate 6b: State locking | Two people run `terraform apply` on the same S3 state at the same moment, with locking on. What happens?
* The second one is refused until the first has finished
- Both run, and the last one to finish overwrites the state
- Terraform merges the two states
- Both are refused
> That is what locking is for. It doesn't stop the second person from then applying older code, though.
? 2 | Professional 1d: Resources created with for_each | You have `count = 3` over a list of names, and remove the first name. What does the plan show?
* Changes to the remaining ones too, because their numbers shift
- Only the first one destroyed
- Nothing at all, because `count` is worked out only during apply
- An error about duplicate names
> With `count` a resource is known by its position. `for_each` uses a key, so removing one leaves the rest alone.
? 2 | Professional 3g: Troubleshoot deployment issues | An apply fails after creating 4 of 10 resources. What do you do?
* Fix the cause, then plan and apply again
- Delete the 4 by hand and start over
- Restore the state from before the apply
- Run `terraform init -reconfigure`
> The four are in the state. The next plan only has the other six left. There is no rollback in Terraform.
? 2 | Professional 5c: Secure CI/CD identities | How should GitHub Actions get its AWS access for Terraform?
* OIDC, swapped for a role with short-lived credentials
- An access key in the repository's secrets, changed yearly
- An access key in `terraform.tfvars`
- The root user's key, limited by an SCP
> There is then no key to leak. The role's trust policy can insist on one repository and one branch.
? 2 | Professional 4a: CI/CD pipelines | Why run `terraform apply tfplan` in the pipeline, with a saved plan, and not plain `terraform apply`?
* It does exactly what was reviewed, or refuses if things have changed
- It is faster, because nothing is locked
- It skips the providers' checks
- It can be run by a pipeline that has no access to the state or to AWS
> Plain apply makes a new plan, which nobody has read. Treat the plan file as secret: it can hold sensitive values.
? 3 | Advanced 4c: Refactor modules | You move `aws_s3_bucket.logs` into a module, and the plan wants to destroy and create it. What do you add?
* A `moved` block, from the old address to the new
- `prevent_destroy = true`
- `depends_on` with the module's name
- `lifecycle { create_before_destroy = true }` in the module
> The address changed, and that is how Terraform knows a resource. `moved` says it is the same one, for everyone who applies later.
? 3 | Advanced 1e: Manage state | You want Terraform to forget a resource but leave it running. What fits?
* A `removed` block with `destroy = false`
- `terraform destroy -target`
- Deleting its block from the code and applying
- `terraform taint`
> Deleting only the code would plan to destroy it. `terraform state rm` does the same job without a review.
? 3 | Advanced 2d: Meta-arguments | An autoscaler changes `desired_count`, and every plan wants to set it back. What do you use?
* `lifecycle { ignore_changes = [desired_count] }`
- `lifecycle { prevent_destroy = true }`
- `depends_on = [the autoscaler]`
- `-refresh=false` on every plan, in the pipeline
> It tells Terraform that something else owns that one setting. Use it sparingly, as it also hides drift.
? 3 | Advanced 1b: terraform plan and its options | A CI job should alert when the real world no longer matches the code. Which command tells it by exit code?
* `terraform plan -detailed-exitcode`
- `terraform validate`
- `terraform show -json tfplan | jq`
- `terraform fmt -check`
> 0 means no changes, 1 an error, and 2 that there are changes.
