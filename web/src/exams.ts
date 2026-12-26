// The exam guide. Facts were checked on 25 December 2026, on the pages linked here unless
// a note says otherwise. Exams change: look at the official page before you pay.
export const CHECKED = "25 December 2026";

export type Exam = {
  name: string;
  code: string;
  grade: "lime" | "cyan" | "coral"; // entry, associate, professional: the colours of the levels
  url: string;
  facts: string; // format, length, price
  lasts: string;
  note: string;
  more?: { label: string; url: string }[];
};
export type Topic = { topic: string; decks: string[]; intro: string; exams: Exam[] };

const AWS = "https://docs.aws.amazon.com/aws-certification/latest";
const CNCF = "https://www.cncf.io/training/certification";
const CURRICULUM = { label: "Curriculum (PDFs)", url: "https://github.com/cncf/curriculum" };

export const TOPICS: Topic[] = [
  {
    topic: "Kubernetes",
    decks: ["kubernetes"],
    intro: "The most respected of these with employers, because the main ones are done on a live cluster, not multiple choice.",
    exams: [
      {
        name: "Certified Kubernetes Administrator",
        code: "CKA",
        grade: "cyan",
        url: "https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/",
        facts: "Hands-on, 2 hours, $445 with one retake. Kubernetes 1.37.",
        lasts: "2 years",
        note: "The closest to running real clusters, and the one to aim for first. Speed with kubectl decides it.",
        more: [CURRICULUM],
      },
      {
        name: "Certified Kubernetes Application Developer",
        code: "CKAD",
        grade: "cyan",
        url: `${CNCF}/ckad/`,
        facts: "Hands-on, 2 hours, about $445.",
        lasts: "2 years",
        note: "Much overlap with CKA, from the side of someone deploying apps.",
        more: [CURRICULUM],
      },
      {
        name: "Certified Kubernetes Security Specialist",
        code: "CKS",
        grade: "coral",
        url: `${CNCF}/cks/`,
        facts: "Hands-on, 2 hours, about $445.",
        lasts: "2 years",
        note: "You must have passed CKA first.",
        more: [CURRICULUM],
      },
      {
        name: "Kubernetes and Cloud Native Associate",
        code: "KCNA",
        grade: "lime",
        url: `${CNCF}/kcna/`,
        facts: "Multiple choice, 90 minutes, about $250.",
        lasts: "2 years",
        note: "An introduction. With a cluster of your own already running, you can skip to CKA.",
        more: [CURRICULUM],
      },
    ],
  },
  {
    topic: "GitOps and Argo",
    decks: ["gitops", "argo"],
    intro: "Two short exams with little competition. They go well next to CKA, and say more when you can show a cluster you run this way.",
    exams: [
      {
        name: "Certified GitOps Associate",
        code: "CGOA",
        grade: "lime",
        url: "https://training.linuxfoundation.org/certification/certified-gitops-associate-cgoa/",
        facts: "Multiple choice, 90 minutes, $250. Checked 26 December 2026.",
        lasts: "2 years",
        note: "The ideas, whichever tool you use: principles, terms and patterns. Levels 1 and 2 of the GitOps deck.",
        more: [CURRICULUM],
      },
      {
        name: "Certified Argo Project Associate",
        code: "CAPA",
        grade: "cyan",
        url: "https://training.linuxfoundation.org/certification/certified-argo-project-associate-capa/",
        facts: "Multiple choice, 90 minutes, $250 with one retake. Checked 26 December 2026.",
        lasts: "2 years",
        note: "Argo Workflows is the largest part (36%), ahead of Argo CD (34%). Argo CD is the one most teams meet, so give Workflows extra time. The Argo deck covers all four projects.",
        more: [CURRICULUM],
      },
    ],
  },
  {
    topic: "Terraform",
    decks: ["terraform"],
    intro: "Inexpensive, short, and named in a lot of job adverts.",
    exams: [
      {
        name: "HashiCorp Certified: Terraform Associate",
        code: "004",
        grade: "lime",
        url: "https://developer.hashicorp.com/certifications/infrastructure-automation",
        facts: "Multiple choice, online, 1 hour, $70.50 plus tax. No free retake. Tests Terraform 1.12.",
        lasts: "2 years",
        note: "Covers HCP Terraform as well, which the lab doesn't use, so read up on that part.",
      },
      {
        name: "Terraform Infrastructure Engineer Professional",
        code: "Professional",
        grade: "coral",
        url: "https://developer.hashicorp.com/certifications/terraform-infrastructure-engineer-professional",
        facts: "Multiple choice, online, 90 minutes, $200 plus tax. No free retake.",
        lasts: "See page",
        note: "CI/CD, security and running many environments. Level 2 of the Terraform deck follows it.",
      },
      {
        name: "Terraform Authoring and Operations Advanced",
        code: "Advanced",
        grade: "coral",
        url: "https://developer.hashicorp.com/certifications/terraform-advanced",
        facts: "Mostly hands-on, in a prepared Linux environment.",
        lasts: "See page",
        note: "Asks for production experience. Level 3 of the Terraform deck follows it.",
        more: [{ label: "Exam content list", url: "https://developer.hashicorp.com/terraform/tutorials/pro-cert/adv-review" }],
      },
    ],
  },
  {
    topic: "Prometheus",
    decks: ["prometheus"],
    intro: "One exam, aimed at people who already run it.",
    exams: [
      {
        name: "Prometheus Certified Associate",
        code: "PCA",
        grade: "cyan",
        url: "https://training.linuxfoundation.org/certification/prometheus-certified-associate/",
        facts: "Multiple choice, 90 minutes, $250 with one retake.",
        lasts: "2 years",
        note: "PromQL is the biggest part (28%), then fundamentals (20%), observability and alerting (18% each), and instrumentation (16%).",
        more: [CURRICULUM],
      },
    ],
  },
  {
    topic: "Docker",
    decks: ["docker"],
    intro: "There is an exam, but Docker skills are usually shown by what you've built.",
    exams: [
      {
        name: "Docker Certified Associate",
        code: "DCA",
        grade: "cyan",
        url: "https://training.mirantis.com/certification/dca-certification-exam/",
        facts: "55 questions, 90 minutes, from $199. Run by Mirantis, not Docker.",
        lasts: "2 years",
        note: "Leans on Swarm, which few places use now. The same money goes further towards CKA.",
      },
    ],
  },
  {
    topic: "AWS",
    decks: ["aws-identity", "aws-network-compute", "aws-storage-operations"],
    intro: "The three AWS decks together cover the ground of the first two exams.",
    exams: [
      {
        name: "Solutions Architect, Associate",
        code: "SAA-C03",
        grade: "cyan",
        url: "https://aws.amazon.com/certification/certified-solutions-architect-associate/",
        facts: "65 questions, 130 minutes, $150.",
        lasts: "3 years",
        note: "The usual first AWS exam, and the best known.",
        more: [{ label: "Exam guide", url: `${AWS}/solutions-architect-associate-03.html` }],
      },
      {
        name: "CloudOps Engineer, Associate",
        code: "SOA-C03",
        grade: "cyan",
        url: `${AWS}/sysops-administrator-associate-03.html`,
        facts: "65 questions, 130 minutes.",
        lasts: "3 years",
        note: "Called SysOps Administrator until September 2025. The nearest fit to an infrastructure background.",
      },
      {
        name: "DevOps Engineer, Professional",
        code: "DOP-C02",
        grade: "coral",
        url: `${AWS}/devops-engineer-professional-02.html`,
        facts: "Professional level. See the exam guide for the format.",
        lasts: "3 years",
        note: "For later. No other exam is required first, but it assumes experience.",
      },
      {
        name: "Developer, Associate",
        code: "DVA-C03",
        grade: "cyan",
        url: `${AWS}/developer-associate-03.html`,
        facts: "New version, from 1 December 2026.",
        lasts: "3 years",
        note: "Study material written for DVA-C02 is out of date now.",
      },
      {
        name: "Cloud Practitioner",
        code: "CLF-C02",
        grade: "lime",
        url: `${AWS}/cloud-practitioner-02.html`,
        facts: "Foundational level. See the exam guide for the format.",
        lasts: "3 years",
        note: "Meant for people new to the cloud. Optional.",
      },
    ],
  },
  {
    topic: "Bash and Linux",
    decks: ["bash"],
    intro: "Nobody certifies Bash alone. It is examined as part of Linux administration.",
    exams: [
      {
        name: "Linux Foundation Certified System Administrator",
        code: "LFCS",
        grade: "cyan",
        url: "https://training.linuxfoundation.org/certification/linux-foundation-certified-sysadmin-lfcs/",
        facts: "Hands-on at a command line, 2 hours, $445.",
        lasts: "2 years",
        note: "Operations and networking are 25% each, then storage and essential commands (20% each), and users (10%).",
      },
      {
        name: "LPIC-1 Linux Administrator",
        code: "101-500 and 102-500",
        grade: "lime",
        url: "https://www.lpi.org/our-certifications/lpic-1-overview/",
        facts: "Two exams, each 60 questions in 90 minutes.",
        lasts: "5 years",
        note: "Questions rather than hands-on. The published objectives make a good free checklist, whether or not you sit it.",
        more: [{ label: "Objectives", url: "https://www.lpi.org/our-certifications/exam-101-102-objectives/" }],
      },
    ],
  },
  {
    topic: "Python",
    decks: ["python"],
    intro: "Employers rarely ask for these. Coracle and its tests say more about you.",
    exams: [
      {
        name: "Certified Entry-Level Python Programmer",
        code: "PCEP-30-03",
        grade: "lime",
        url: "https://pythoninstitute.org/pcep",
        facts: "35 questions, 50 minutes. Price depends on currency: see their store.",
        lasts: "5 years",
        note: "A tidy target if you like having one while learning the basics.",
      },
      {
        name: "Certified Associate Python Programmer",
        code: "PCAP-31-04",
        grade: "cyan",
        url: "https://pythoninstitute.org/pcap",
        facts: "42 questions, 65 minutes. Price depends on currency: see their store.",
        lasts: "5 years",
        note: "A new version. Older courses are for PCAP-31-03.",
      },
    ],
  },
  {
    topic: "Go",
    decks: ["go"],
    intro: "There is no official Go certification: neither Google nor the Go team runs one. A small tool on your GitHub is worth more.",
    exams: [
      {
        name: "Ardan Labs Go certification",
        code: "Unofficial",
        grade: "cyan",
        url: "https://www.ardanlabs.com/news/2025/ardan-labs-launches-go-and-rust-certification-exams/",
        facts: "From a well-known Go training company. See their page for the format and price.",
        lasts: "See page",
        note: "Only if you want a structured goal.",
      },
    ],
  },
];
