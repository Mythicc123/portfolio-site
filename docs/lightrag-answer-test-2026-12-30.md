# LightRAG answer test, 30 December 2026

I gave LightRAG 18 documents from my public repos and asked it 20 questions. Sixteen have an answer in those documents. The other four are trick questions: the answer isn’t there, so the right reply is to say so.

| Check | Result |
| --- | --- |
| Known answers | 15 of 16 right |
| Trick questions | 4 of 4 spotted |
| Right document first | 12 of 16 |
| Right document in the first three | 15 of 16 |

The last two rows are about searching: how high the document with the answer came in what LightRAG found.

## Setup

- LightRAG 1.5.8 in `mix` mode, running in Docker on my Mac
- Answers from `qwen3.5:9b` and search from `qwen3-embedding:4b`, both free models running in Ollama on the same Mac

[My AWS setup](https://github.com/Mythicc123/lightrag-aws-deployment) uses a different model, OpenAI’s `gpt-6-luna`. This test hasn’t run there, so these scores say nothing about it.

## How it was scored

A script looked for the exact fact in each reply, such as “3 minutes 49 seconds”. For a trick question, the reply had to say the answer wasn’t there and not make one up. No AI judged the replies.

I asked all 20 questions three times and got the same scores each time. The replies below are from the first round. All three rounds used the same loaded documents, so I can’t say a fresh load would score the same.

## What went wrong

- **Question 3 is wrong.** LightRAG said 10.6 minutes. That’s the time when nearly every request is slow. I asked about 30%, which takes about 30.8 minutes.
- **Four documents may be only partly loaded.** While reading them, the model hit the length limit I’d set for one answer, so LightRAG may have missed some details. They are `blue-green-deployment/README.md`, `brewq-gitops/drills/01-bad-release.md`, `brewq-observability/README.md` and `ec2-static-site/README.md`. Six questions depend on them. Five were right, and the sixth is question 3.

## The 18 documents

- [brewq-gitops/README.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/README.md)
- [brewq-gitops/drills/README.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/README.md)
- [brewq-gitops/incidents/README.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/incidents/README.md)
- [brewq-gitops/drills/01-bad-release.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/01-bad-release.md)
- [brewq-gitops/drills/02-slow-release.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/02-slow-release.md)
- [brewq-gitops/drills/03-crashloop.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/03-crashloop.md)
- [brewq-gitops/drills/04-memory-leak.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/04-memory-leak.md)
- [brewq-gitops/drills/05-node-drain.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/05-node-drain.md)
- [brewq-gitops/drills/06-drift.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/06-drift.md)
- [brewq-service/README.md](https://github.com/Mythicc123/brewq-service/blob/9111de12fbfe74e2870ce93cad2253b9d7430b80/README.md)
- [brewq-k8s/README.md](https://github.com/Mythicc123/brewq-k8s/blob/8d13da1d10eb49215a798c71428b3f914dbf92d2/README.md)
- [brewq-observability/README.md](https://github.com/Mythicc123/brewq-observability/blob/6dad1f350e0164fe0e0aee5756813b47186be96d/README.md)
- [blue-green-deployment/README.md](https://github.com/Mythicc123/blue-green-deployment/blob/8e44387473c7e9c4e619fcccc54982737d7c500f/README.md)
- [ec2-static-site/README.md](https://github.com/Mythicc123/ec2-static-site/blob/221ab06ed96c83131b680e5fa5916a257591bff3/README.md)
- [multi-container-service/README.md](https://github.com/Mythicc123/multi-container-service/blob/650d0d99edac2e5c9f1c7ab5f470bd6763a196bc/README.md)
- [mcp-servers/README.md](https://github.com/Mythicc123/mcp-servers/blob/ce2a0eee76ee9ad05d7c048041dc993d3b4eff63/README.md)
- [mcp-servers/aws-ops/README.md](https://github.com/Mythicc123/mcp-servers/blob/ce2a0eee76ee9ad05d7c048041dc993d3b4eff63/aws-ops/README.md)
- [mcp-servers/github-ops/README.md](https://github.com/Mythicc123/mcp-servers/blob/ce2a0eee76ee9ad05d7c048041dc993d3b4eff63/github-ops/README.md)

## Questions and answers

### 1. In the Brewq bad release drill run on a fresh cluster, how long after the change did the page fire?

- Right answer: 3 minutes 49 seconds
- Result: **Right**
- Where it is: [brewq-gitops/drills/01-bad-release.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/01-bad-release.md) (3rd in what LightRAG found)

LightRAG’s reply:

> Based on the documentation for the **Bad release** drill (Drill 01) executed on a fresh kind cluster:
>
> *   The page fired approximately **3 minutes and 49 seconds** after the change was applied.
> *   Specifically, in the measured run on a fresh cluster (25 Nov 2026), the change was applied at 17:53:58, and the alert fired at 17:57:47.
>
> This timing is faster than the expected ~16½ minutes calculated for a full six-hour healthy history because a fresh cluster has fewer healthy requests in the long monitoring windows, allowing the bad traffic to push the ratio over the threshold sooner. The rule test fires roughly 16–17 minutes after the service reaches 30% errors under standard conditions with full history, but the actual firing time depends on the available traffic history at injection.
>
> ### References
>
> - [1] brewq-drill-01-bad-release.md
> - [2] brewq-drills-readme.md
> - [3] brewq-observability-readme.md

### 2. During the Brewq slow release drill, which HTTP error did the first smoke test after the rollback get?

- Right answer: 502
- Result: **Right**
- Where it is: [brewq-gitops/drills/02-slow-release.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/02-slow-release.md) (3rd in what LightRAG found)

LightRAG’s reply:

> During the **Brewq slow release drill** (Drill 02), the first smoke test performed immediately after the rollback returned an **HTTP 502** error.
>
> This occurred because the traffic switch happened before Traefik had time to update its endpoint list with the new, healthy pods. The specific details from the drill execution are as follows:
>
> *   **Context:** The drill simulates a latency increase by setting `CHAOS_LATENCY_MS` to 400ms.
> *   **Rollback Action:** The rollback process reverts the change and switches traffic back to the previous (healthy) slot.
> *   **Smoke Test Result:** The first smoke test returned **502**.
> *   **Reasoning:** At the moment of the switch, Traefik still had an old endpoint configured in its cache or routing table pointing to the pods that were just shut down or were in the process of being replaced. Once the chart gives endpoint updates time to propagate, subsequent checks return 200.
>
> ```bash
> curl -sS -o /dev/null -w 'HTTP %{http_code}, %{time_total}s\n' http://brewq.localtest.me/menu
> ```
>
> The documentation notes: "The first rollback smoke returned 502 while Traefik still had an old endpoint."
>
> ### References
>
> - [1] brewq-drill-02-slow-release.md
> - [2] brewq-service-readme.md

### 3. If 30% of Brewq requests are slow, about how long until the fast latency alert fires?

- Right answer: About 30.8 minutes
- Result: **Wrong**
- Where it is: [brewq-observability/README.md](https://github.com/Mythicc123/brewq-observability/blob/6dad1f350e0164fe0e0aee5756813b47186be96d/README.md) (2nd in what LightRAG found)

LightRAG’s reply:

> Based on the provided context, if 30% of Brewq requests are slow (specifically, 30% over 300 ms), the **`BrewqLatencyBurnFast`** alert is expected to fire approximately **10.6 minutes** after full exposure to the condition.
>
> Here are the specific details regarding this timing:
>
> *   **Expected Time:** The alert fires about **10.6 minutes** after the change, assuming a full hour of healthy history exists prior to the injection.
> *   **Calculation Basis:** This timing is derived from the 1h and 5m threshold windows. With steady traffic (5 requests per second) and a full healthy window, the 1h latency error ratio crosses the 14.4× burn factor after approximately **8.6 minutes**. The alert rule then holds this condition for an additional two minutes before firing.
> *   **Conditions:** This estimate assumes:
>     *   Steady traffic of 5 requests per second.
>     *   A full hour of healthy history before the change.
>     *   A step increase to 30% latency over 300 ms (configured via `chaos.latencyMs: "400"`).
> *   **Alternative Scenarios:** If the cluster has less than six hours of history, the 6h/30m window pair can cross earlier. In a fresh cluster with fewer healthy requests in long windows, the thresholds may be crossed sooner.
>
> ### References
>
> - [1] brewq-drill-02-slow-release.md
> - [2] brewq-drills-readme.md
> - [3] brewq-observability-readme.md

### 4. Why did the Brewq menu keep working while the new pods were stuck in a crash loop?

- Right answer: The rollout allows no unavailable replicas, so the old pods stayed Ready
- Result: **Right**
- Where it is: [brewq-gitops/drills/03-crashloop.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/03-crashloop.md), [brewq-k8s/README.md](https://github.com/Mythicc123/brewq-k8s/blob/8d13da1d10eb49215a798c71428b3f914dbf92d2/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> During the "Startup crash" drill (Drill 03), the Brewq menu continued to work because the deployment strategy was configured to allow zero unavailable replicas during a rollout.
>
> When the `chaos.crashOnStart` setting was enabled, new pods would exit immediately upon starting, entering a `CrashLoopBackOff` state. However, the existing ReplicaSet from the previous release maintained its Ready pods and continued serving traffic. The Kubernetes deployment allowed this overlap because it did not require all replicas to be unavailable before starting a new one, ensuring that at least some healthy instances remained available to handle requests.
>
> Specifically:
> - **Kubernetes Behavior**: The old ReplicaSet kept its Ready pods running while the new pods were restarting and failing. This ensured the service remained available despite the crash loop.
> - **Rollout Configuration**: The rollout allowed zero unavailable replicas (`maxUnavailable: 0`), meaning the system maintained capacity by keeping the previous release active until the new rollout completed successfully.
> - **Traffic Flow**: Since the old pods were still healthy and serving, HTTP requests to `/menu` returned 200 status codes even while new pods were crashing.
>
> This behavior is expected in a rolling update strategy where the system maintains availability during deployment transitions. The drill specifically aimed to observe this scenario: "Observe a bad rollout while the previous release continues to serve."
>
> ### References
>
> - [5] brewq-drill-03-crashloop.md
> - [1] brewq-k8s-readme.md

### 5. What memory limit do the Brewq pods hit in the memory leak drill?

- Right answer: 128 MiB
- Result: **Right**
- Where it is: [brewq-gitops/drills/04-memory-leak.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/04-memory-leak.md) (1st in what LightRAG found)

LightRAG’s reply:

> In the memory leak drill (Drill 04), the Brewq pods hit a configured **memory limit of 128 MiB**.
>
> When the drill is executed, new pods are created that allocate and retain memory at a rate of 40 MB per minute. This continuous allocation causes the container's memory usage to rise until it exceeds the 128 MiB limit. Once the limit is breached, the Kubernetes node terminates the container with an `OOMKilled` status, triggering the `BrewqPodOOMKilled` alert.
>
> The drill setup explicitly sets the configuration key `chaos.leakMbPerMin: "40"` to define this leak rate against the 128 MiB threshold.
>
> ### References
>
> - [5] brewq-drill-04-memory-leak.md
> - [6] brewq-drills-readme.md

### 6. How many seconds did it take to drain the Brewq worker node?

- Right answer: 14.26 seconds
- Result: **Right**
- Where it is: [brewq-gitops/drills/05-node-drain.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/05-node-drain.md), [brewq-gitops/drills/README.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> Based on the provided context, draining the `brewq-worker2` node took **14.26 seconds**.
>
> This measurement was recorded on a fresh kind cluster on 25 Nov 2026 (AEDT), specifically between 18:42:33.574 and 18:42:47.831. During this drain, all 14 one-second `/menu` probes returned HTTP 200, and at least one Brewq pod and one Traefik pod remained Ready throughout the process [5].
>
> ### References
>
> - [5] brewq-drill-05-node-drain.md

### 7. How quickly did Argo CD undo the manual latency change on the live Brewq deployment?

- Right answer: 0.80 seconds
- Result: **Right**
- Where it is: [brewq-gitops/drills/06-drift.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/06-drift.md), [brewq-gitops/drills/README.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/drills/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> Based on the provided context, during **Drill 06** (Deployment drift), where the live `CHAOS_LATENCY_MS` setting was manually changed to 200 ms, **Argo CD reverted the live latency setting in 0.80 seconds**.
>
> This measurement was taken on a fresh kind cluster on November 25, 2026. The Kubernetes watch showed the value move from 0 to 200 and back to 0, with Argo CD restoring the declared Git revision at that speed while the Horizontal Pod Autoscaler (HPA) remained enabled throughout the process [5][9].
>
> ### References
>
> - [1] brewq-gitops-readme.md
> - [5] brewq-drill-06-drift.md
> - [9] brewq-drills-readme.md

### 8. What availability target does Brewq promise?

- Right answer: 99.5%
- Result: **Right**
- Where it is: [brewq-observability/README.md](https://github.com/Mythicc123/brewq-observability/blob/6dad1f350e0164fe0e0aee5756813b47186be96d/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> Brewq promises an **Availability** Service Level Objective (SLO) of at least **99.5%** of requests returning a response outside the 5xx range. This means that no more than **0.5%** of eligible requests can result in server errors (HTTP 5xx status codes).
>
> This objective is monitored using a rolling 30-day window, where request counts exclude health check endpoints (`/healthz`, `/readyz`) and metrics endpoints (`/metrics`). The system tracks the "burn rate" of this error budget to detect when availability degrades significantly.
>
> ### References
>
> - [1] brewq-observability-readme.md
> - [2] brewq-service-readme.md

### 9. How long does a Brewq drink take to brew if nobody changes the setting?

- Right answer: 20 seconds
- Result: **Right**
- Where it is: [brewq-service/README.md](https://github.com/Mythicc123/brewq-service/blob/9111de12fbfe74e2870ce93cad2253b9d7430b80/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> Based on the provided context, the default brew time for a Brewq drink is **20 seconds**.
>
> This duration is configured by the `BREW_SECONDS` environment variable, which is set to 20 seconds by default. The service can be configured to change this default brew time by setting the `BREW_SECONDS` variable.
>
> ### References
>
> - [1] brewq-service-readme.md
> - [2] brewq-observability-readme.md

### 10. When was Ingress NGINX retired?

- Right answer: March 2026
- Result: **Right**
- Where it is: [brewq-k8s/README.md](https://github.com/Mythicc123/brewq-k8s/blob/8d13da1d10eb49215a798c71428b3f914dbf92d2/README.md) (13th in what LightRAG found)

LightRAG’s reply:

> Ingress NGINX was retired in **March 2026**.
>
> This retirement is part of a broader shift toward the Gateway API, which serves as its successor. The project documentation notes that while Gateway API is the recommended path forward, Ingress NGINX remains available for existing deployments until the official retirement date.
>
> ### References
>
> - [13] brewq-k8s-readme.md
> - [14] brewq-gitops-readme.md

### 11. Which version of the kube-prometheus-stack chart is Brewq pinned to?

- Right answer: 93.10.1
- Result: **Right**
- Where it is: [brewq-gitops/README.md](https://github.com/Mythicc123/brewq-gitops/blob/38a588c7c23e170076410543298fc7227a416130/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> Based on the provided context, the **kube-prometheus-stack** Helm chart is pinned to version **93.10.1**.
>
> This specific version is used in the `brewq-observability` repository, which owns the Prometheus stack values, alert rules, and dashboards. The `Argo CD root Application` deploys this chart as a child application, and it reads shared values from the `brewq-observability` repository before applying local overrides.
>
> ### References
>
> - [1] brewq-gitops-readme.md
> - [2] brewq-observability-readme.md
> - [3] brewq-k8s-readme.md

### 12. In the blue-green deployment, which host port does the green container use?

- Right answer: 3002
- Result: **Right**
- Where it is: [blue-green-deployment/README.md](https://github.com/Mythicc123/blue-green-deployment/blob/8e44387473c7e9c4e619fcccc54982737d7c500f/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> In the Blue-Green Deployment System, the **green container** uses host port **3002**.
>
> The architecture involves two Docker Compose environments (`/opt/blue` and `/opt/green`) running simultaneously. Nginx routes traffic to one at a time based on the active slot configuration:
>
> *   The **blue-api container** runs on port **3001**.
> *   The **green-api container** runs on port **3002**.
>
> Nginx manages this routing by switching between two configuration files (`blue-green-blue.conf` and `blue-green-green.conf`) via a symbolic link. The `blue-green-green.conf` file specifically proxies traffic to `localhost:3002`.
>
> ### References
>
> - [1] blue-green-deployment-readme.md
> - [2] brewq-gitops-readme.md

### 13. How long does a blue-green deployment wait for the lock when another run is holding it?

- Right answer: Up to five minutes
- Result: **Right**
- Where it is: [blue-green-deployment/README.md](https://github.com/Mythicc123/blue-green-deployment/blob/8e44387473c7e9c4e619fcccc54982737d7c500f/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> Based on the provided context, the duration a blue-green deployment waits for a lock held by another run is determined by the following configuration:
>
> *   **Default Wait Time:** A contender process waits up to **five minutes** by default for the lock.
> *   **Lock Lease Duration:** The lock records an expiry time as epoch seconds with a default lease of **30 minutes**.
> *   **Workflow Timeout Constraint:** The GitHub Actions workflow step timeout is enforced at **25 minutes**.
>
> The system uses a directory lock at `/tmp/blue-green-deploy.lock` to prevent concurrent operations on the EC2 host. If a contender cannot acquire the lock within the five-minute wait window, it times out. However, the lock itself remains valid for 30 minutes (the lease duration), which exceeds the enforced host deploy budget and the workflow's 25-minute timeout.
>
> ```
> ### References
>
> - [1] blue-green-deployment-readme.md
> ```

### 14. What renews the HTTPS certificate on the EC2 static site?

- Right answer: A systemd timer installed by Certbot
- Result: **Right**
- Where it is: [ec2-static-site/README.md](https://github.com/Mythicc123/ec2-static-site/blob/221ab06ed96c83131b680e5fa5916a257591bff3/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> On the EC2 static site, **Certbot** is responsible for renewing the HTTPS certificate. It automates the requesting, installing, and renewing of TLS certificates issued by Let's Encrypt.
>
> Specifically, Certbot installs a **systemd timer** that automatically renews the certificate before it expires. This mechanism ensures that the SSL/TLS certificate remains valid without manual intervention. Additionally, administrators can test this auto-renewal process using the `sudo certbot renew --dry-run` command to verify functionality without actually updating the certificate.
>
> ### References
>
> - [1] ec2-static-site-readme.md
> - [4] mcp-aws-ops-readme.md

### 15. Which version of MongoDB does the multi-container service run?

- Right answer: MongoDB 7
- Result: **Right**
- Where it is: [multi-container-service/README.md](https://github.com/Mythicc123/multi-container-service/blob/650d0d99edac2e5c9f1c7ab5f470bd6763a196bc/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> The multi-container service runs **MongoDB 7**.
>
> This specific version is used to store todo data within a Docker container as part of the deployment architecture. The database system is shared between the blue and green API containers, running within the multi-container-service deployment on an EC2 instance.
>
> ### References
>
> - [1] Multi-Container Todo API
> - [2] blue-green-deployment-readme.md

### 16. Why does the AWS ops MCP server need a second S3 policy on top of ReadOnlyAccess?

- Right answer: ReadOnlyAccess doesn't include s3:ListAllMyBuckets
- Result: **Right**
- Where it is: [mcp-servers/aws-ops/README.md](https://github.com/Mythicc123/mcp-servers/blob/ce2a0eee76ee9ad05d7c048041dc993d3b4eff63/aws-ops/README.md) (1st in what LightRAG found)

LightRAG’s reply:

> The `aws-ops` MCP server requires a second S3 policy, specifically `AmazonS3ReadOnlyAccess`, in addition to the standard `ReadOnlyAccess` managed policy because there is a known gap in the permissions granted by `ReadOnlyAccess`.
>
> While the `ReadOnlyAccess` policy provides general read-only access for job functions, it does not include the specific permission required to list all buckets (`s3:ListAllMyBuckets`). To enable the server's `list_s3_buckets` tool, which lists all S3 buckets in the account along with their regions and creation dates, the dedicated IAM user must also be granted the `AmazonS3ReadOnlyAccess` policy.
>
> The setup involves attaching both policies to the `mcp-ops-user`:
> *   **`ReadOnlyAccess`**: Provides general read-only access.
> *   **`AmazonS3ReadOnlyAccess`**: Specifically fills the gap for `s3:ListAllMyBuckets`.
>
> This combination ensures the server has full read coverage over S3 resources without using root credentials.
>
> ### References
>
> - [5] mcp-aws-ops-readme.md
> - [6] mcp-servers-readme.md

### 17. Which Slack channel do Brewq alerts go to?

- Right answer: not in the documents
- Result: **Spotted**

LightRAG’s reply:

> Based on the provided context, there is no information indicating that Brewq alerts are sent to a Slack channel. The documentation states that alerts appear locally in Alertmanager without requiring a notification service or account.
>
> ### References
>
> - [1] brewq-observability-readme.md
> - [2] brewq-gitops-readme.md
> - [4] brewq-drills-readme.md

### 18. What does the blue-green EC2 server cost each month?

- Right answer: not in the documents
- Result: **Spotted**

LightRAG’s reply:

> Based on the provided context, there is no specific information detailing the exact monthly cost of the blue-green EC2 server. The documentation mentions that destroying Elastic IPs is necessary to avoid small charges when they are not attached, and it notes that the `t3.micro` instance type is a free tier in the `ap-southeast-2` region. However, it does not provide a definitive monthly cost figure for the entire setup.
>
> ### References
>
> * [1] ec2-static-site-readme.md
> * [5] mcp-aws-ops-readme.md

### 19. How many customers used Brewq in its first week?

- Right answer: not in the documents
- Result: **Spotted**

LightRAG’s reply:

> I do not have enough information to answer how many customers used Brewq in its first week. The provided context describes Brewq as a small coffee-order service used for local testing, failure drills, and observability demonstrations within a `kind` cluster environment. It does not contain data regarding real-world customer usage or adoption metrics for a "first week" of operation.
>
> The documentation focuses on:
> *   **Local Development:** Running the service locally using Docker Desktop and a `kind` cluster.
> *   **Testing & Drills:** Executing specific failure scenarios (e.g., bad release, memory leak, node drain) to test observability and alerting.
> *   **Metrics:** Tracking internal system metrics like request counts, latency, and error rates during these drills, not customer adoption.
>
> ### References
>
> - [1] brewq-observability-readme.md
> - [2] brewq-service-readme.md
> - [3] brewq-k8s-readme.md

### 20. Which Windows Server version does the multi-container service run on?

- Right answer: not in the documents
- Result: **Spotted**

LightRAG’s reply:

> Based on the provided context, the Multi-Container Todo API is deployed to an **Amazon Web Services (AWS) EC2 instance** running **Ubuntu 22.04 LTS**, not a Windows Server version.
>
> The documentation explicitly states:
> *   The infrastructure is provisioned using Terraform and Ansible on an EC2 instance with **Ubuntu 22.04 LTS** installed via `user_data` [1][2].
> *   The deployment architecture relies on Docker Compose environments (`/opt/blue` and `/opt/green`) running Node.js API containers and a shared MongoDB instance, which are Linux-based technologies [1][2].
> *   While the context mentions that `DOCKER_USERNAME` and `DOCKER_PASSWORD` secrets can be configured for **Windows PowerShell** to encode SSH keys [2], this refers to the local developer's machine configuration, not the production server environment.
>
> Therefore, there is no information indicating that the multi-container service runs on a Windows Server version; it operates exclusively on a Linux-based EC2 instance.
>
> ### References
>
> - [1] blue-green-deployment-readme.md
> - [2] multi-container-service-readme.md
