// Idempotent script to clean up existing job vacancy cards and add 20 new professional job cards.
import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";
import * as generatedClient from "../../src/generated/prisma/client.js";

config({ quiet: true });

const { PrismaClient } = ((generatedClient as { default?: typeof generatedClient }).default ??
  generatedClient) as typeof generatedClient;

type PrismaClient = InstanceType<typeof PrismaClient>;

interface ExistingCardCorrection {
  id: string;
  title: string;
  location: string;
  companyName: string;
  contractType: "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "TEMPORARY" | "FREELANCE";
  description: string;
  salaryMin?: number;
  salaryMax?: number;
  perks?: string[];
  skills: Array<{ slug: string; label: string }>;
}

const EXISTING_CARD_UPDATES: ExistingCardCorrection[] = [
  {
    id: "cce9b5a2-f3eb-4201-91c6-cd89a462240f",
    title: "Cybersecurity Analyst",
    location: "New York, USA",
    companyName: "Shek Technologies",
    contractType: "FULL_TIME",
    description: "We are seeking a dedicated Cybersecurity Analyst to monitor network traffic, identify potential security vulnerabilities, evaluate threat vectors, and implement robust defense strategies to protect enterprise network infrastructure and cloud environments.",
    salaryMin: 95000, salaryMax: 125000,
    perks: ["Remote first", "Health insurance", "Training budget"],
    skills: [
      { slug: "cyber-security", label: "Cybersecurity" },
      { slug: "vulnerability-assessment", label: "Vulnerability Assessment" },
      { slug: "network-security", label: "Network Security" },
    ],
  },
  {
    id: "53cd33bc-6354-410c-a7ab-a349f8f06515",
    title: "Information Security Specialist",
    location: "Beijing, China",
    companyName: "Beihang University",
    contractType: "FULL_TIME",
    description: "Seeking an experienced Information Security Specialist to conduct comprehensive security audits, harden campus network infrastructure, enforce data protection policies, and manage incident response protocols for academic research systems.",
    salaryMin: 70000, salaryMax: 95000,
    perks: ["Academic atmosphere", "Health insurance", "Flexible hours"],
    skills: [
      { slug: "information-security", label: "Information Security" },
      { slug: "security-auditing", label: "Security Auditing" },
      { slug: "incident-response", label: "Incident Response" },
    ],
  },
  {
    id: "c55a2486-0ca5-42bc-9468-1e13746fb6df",
    title: "Senior Java Software Engineer",
    location: "Shanghai, China",
    companyName: "Beihang University",
    contractType: "FULL_TIME",
    description: "Looking for an accomplished Senior Java Software Engineer to design, develop, and scale high-performance backend microservices using Spring Boot, Hibernate, and relational databases for university research applications.",
    salaryMin: 85000, salaryMax: 115000,
    perks: ["Research grants", "Flexible hours", "Gym membership"],
    skills: [
      { slug: "java", label: "Java" },
      { slug: "spring-boot", label: "Spring Boot" },
      { slug: "sql", label: "SQL" },
    ],
  },
  {
    id: "9ac45d26-e214-42fe-a521-9bf5268ef43d",
    title: "Full-Stack Java Developer",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Develop, maintain, and improve scalable web applications and enterprise backend services using Java, SQL, and modern JavaScript frameworks. Collaborate with cross-functional engineering teams to deliver reliable, secure, and user-friendly software solutions.",
    salaryMin: 90000, salaryMax: 130000,
    perks: ["Hybrid work", "Meal vouchers", "Training budget"],
    skills: [
      { slug: "java", label: "Advanced Java" },
      { slug: "spring-boot", label: "Spring Boot" },
      { slug: "javascript", label: "JavaScript" },
      { slug: "sql", label: "SQL" },
      { slug: "rest-apis", label: "REST APIs" },
      { slug: "git", label: "Git" },
    ],
  },
  {
    id: "888f44d1-696c-4c1b-bf22-80e2d0e77718",
    title: "IT Operations Manager",
    location: "Shanghai, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Lead global enterprise IT operations, oversee cloud and on-premise hardware/software deployments, optimize network infrastructure performance, and manage high-performing technical support teams.",
    salaryMin: 110000, salaryMax: 145000,
    perks: ["Hybrid work", "Private health insurance", "Stock options"],
    skills: [
      { slug: "it-operations", label: "IT Operations" },
      { slug: "infrastructure", label: "Infrastructure" },
      { slug: "agile", label: "Agile Management" },
    ],
  },
  {
    id: "fa8c9420-04c9-4e2a-8b43-ad5f9b7acaf1",
    title: "SOC Security Analyst (Level 1)",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Join our Security Operations Center as a Tier 1 SOC Analyst responsible for monitoring SIEM alerts, triaging security incidents, analyzing threat vectors, and escalating security events to senior engineers.",
    salaryMin: 65000, salaryMax: 85000,
    perks: ["Training budget", "Meal vouchers", "Health insurance"],
    skills: [
      { slug: "soc-operations", label: "SOC Operations" },
      { slug: "siem", label: "SIEM Alerting" },
      { slug: "incident-response", label: "Incident Response" },
    ],
  },
  {
    id: "d4941244-f83b-4942-8a29-3a3843cb2d6a",
    title: "IT Support Specialist",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "PART_TIME",
    description: "Provide frontline technical assistance, hardware and software troubleshooting, user account provisioning, and IT onboarding support for regional office teams.",
    salaryMin: 35000, salaryMax: 48000,
    perks: ["Flexible hours", "Meal vouchers"],
    skills: [
      { slug: "it-support", label: "IT Support" },
      { slug: "customer-service", label: "Customer Service" },
      { slug: "troubleshooting", label: "Troubleshooting" },
    ],
  },
  {
    id: "03e9792f-4c9a-4a21-b32a-79437d581c29",
    title: "Cybersecurity Intern",
    location: "Shanghai, China",
    companyName: "Google",
    contractType: "INTERNSHIP",
    description: "An exciting internship opportunity for aspiring security professionals to gain hands-on experience in threat intelligence gathering, vulnerability analysis, and security automation under senior mentorship.",
    salaryMin: 28000, salaryMax: 36000,
    perks: ["Mentoring", "Learning budget", "Team events"],
    skills: [
      { slug: "cyber-security", label: "Cybersecurity" },
      { slug: "vulnerability-analysis", label: "Vulnerability Analysis" },
      { slug: "python", label: "Python" },
    ],
  },
  {
    id: "ddf01070-78f6-46b0-8d19-288cced28510",
    title: "Penetration Tester",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Conduct comprehensive vulnerability assessments and ethical penetration tests on web applications, enterprise networks, and cloud services to strengthen overall security posture.",
    salaryMin: 85000, salaryMax: 115000,
    perks: ["Hybrid work", "Conference budget", "Private health insurance"],
    skills: [
      { slug: "penetration-testing", label: "Penetration Testing" },
      { slug: "ethical-hacking", label: "Ethical Hacking" },
      { slug: "python", label: "Python" },
    ],
  },
  {
    id: "1b1d66b3-0e9b-4127-b3ff-f9600dc20372",
    title: "IT Helpdesk & Systems Administrator",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "PART_TIME",
    description: "Manage internal helpdesk requests, administer enterprise Active Directory and Single Sign-On (SSO) systems, and ensure seamless IT operations across local workstations.",
    salaryMin: 40000, salaryMax: 55000,
    perks: ["Flexible hours", "Training budget"],
    skills: [
      { slug: "system-administration", label: "System Administration" },
      { slug: "active-directory", label: "Active Directory" },
      { slug: "sql", label: "SQL" },
    ],
  },
  {
    id: "1f00c27e-bebc-435d-bb45-cd624ebeaa82",
    title: "Senior Penetration Tester",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Lead offensive security engagements, execute advanced threat simulations, evaluate complex web application architectures, and deliver actionable remediation reports.",
    salaryMin: 110000, salaryMax: 145000,
    perks: ["Remote first", "Stock options", "Health insurance"],
    skills: [
      { slug: "penetration-testing", label: "Penetration Testing" },
      { slug: "red-teaming", label: "Red Teaming" },
      { slug: "python", label: "Python" },
    ],
  },
  {
    id: "0b655489-2ec0-4b18-9b7a-8738f626d4f0",
    title: "Senior Backend Software Engineer",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "PART_TIME",
    description: "Architect and scale high-availability distributed backend services, mentor junior developers, optimize SQL queries, and drive technical excellence across core engineering initiatives.",
    salaryMin: 95000, salaryMax: 135000,
    perks: ["Flexible hours", "Training budget"],
    skills: [
      { slug: "java", label: "Java" },
      { slug: "sql", label: "SQL" },
      { slug: "distributed-systems", label: "Distributed Systems" },
    ],
  },
  {
    id: "619857f6-adb2-4685-98b9-16f2fcb441ad",
    title: "Cybersecurity Manager",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Direct our regional cybersecurity program, formulate risk management strategies, manage compliance frameworks (ISO 27001/GDPR), and lead technical incident response operations.",
    salaryMin: 125000, salaryMax: 165000,
    perks: ["Hybrid work", "Stock options", "Private health insurance"],
    skills: [
      { slug: "cyber-security", label: "Cybersecurity Management" },
      { slug: "risk-assessment", label: "Risk Assessment" },
      { slug: "compliance", label: "Compliance" },
    ],
  },
  {
    id: "ccd6cd82-6139-4040-887e-ac1d50fc35ea",
    title: "Junior Software Developer",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "PART_TIME",
    description: "Build clean, maintainable software features, write automated unit and integration tests, and collaborate closely with product managers and senior engineers in an agile team.",
    salaryMin: 32000, salaryMax: 45000,
    perks: ["Mentoring", "Flexible hours", "Learning budget"],
    skills: [
      { slug: "java", label: "Java" },
      { slug: "javascript", label: "JavaScript" },
      { slug: "git", label: "Git" },
    ],
  },
  {
    id: "ad7cb746-6ae0-4f61-a0e0-9c4760117706",
    title: "Junior IT Support Specialist",
    location: "Shanghai, China",
    companyName: "Google",
    contractType: "INTERNSHIP",
    description: "Support end-users with workstation hardware and software troubleshooting, asset tracking, peripheral setup, and internal technical documentation.",
    salaryMin: 26000, salaryMax: 34000,
    perks: ["Mentoring", "Meal vouchers"],
    skills: [
      { slug: "it-support", label: "IT Support" },
      { slug: "troubleshooting", label: "Troubleshooting" },
    ],
  },
  {
    id: "fac80c96-5dcd-4a61-9e88-5fc7686fa56b",
    title: "Information Security Lead",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Oversee cloud security architecture reviews, perform threat modeling, and lead secure software development lifecycle (SSDLC) initiatives across business platforms.",
    salaryMin: 120000, salaryMax: 155000,
    perks: ["Hybrid work", "Health insurance", "Stock options"],
    skills: [
      { slug: "information-security", label: "Information Security" },
      { slug: "threat-modeling", label: "Threat Modeling" },
      { slug: "cloud-security", label: "Cloud Security" },
    ],
  },
  {
    id: "369d78b7-bb61-4999-a460-c47d80552ed2",
    title: "Senior Full-Stack Web Developer",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "PART_TIME",
    description: "Design and implement responsive web applications, optimize frontend rendering performance, and build scalable backend APIs using modern web technology stacks.",
    salaryMin: 80000, salaryMax: 110000,
    perks: ["Remote first", "Flexible hours"],
    skills: [
      { slug: "javascript", label: "JavaScript" },
      { slug: "typescript", label: "TypeScript" },
      { slug: "react", label: "React" },
      { slug: "node-js", label: "Node.js" },
    ],
  },
  {
    id: "87313204-a2c0-4f88-8111-590b9a797b9c",
    title: "Enterprise IT Infrastructure Manager",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "PART_TIME",
    description: "Manage hybrid cloud and on-premise data center infrastructure, oversee vendor procurement, and direct strategic IT modernization initiatives for optimal reliability.",
    salaryMin: 90000, salaryMax: 125000,
    perks: ["Flexible hours", "Training budget"],
    skills: [
      { slug: "infrastructure", label: "Infrastructure" },
      { slug: "cloud", label: "Cloud Management" },
      { slug: "it-operations", label: "IT Operations" },
    ],
  },
  {
    id: "f1f9deb5-1b1a-467a-b23c-9a57a84d5d6c",
    title: "Red Team Lead",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Lead adversary emulation operations, execute advanced targeted cyber attack simulations, evaluate defense mechanisms, and drive security engineering hardening.",
    salaryMin: 130000, salaryMax: 170000,
    perks: ["Hybrid work", "Stock options", "Conference budget"],
    skills: [
      { slug: "red-teaming", label: "Red Teaming" },
      { slug: "ethical-hacking", label: "Ethical Hacking" },
      { slug: "penetration-testing", label: "Penetration Testing" },
    ],
  },
  {
    id: "c4de9708-35e0-4655-8321-ab53094f4d79",
    title: "iOS Application Developer",
    location: "Shanghai, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Build high-performance, intuitive mobile applications for iOS using Swift and SwiftUI. Implement robust client architectures, integrate RESTful APIs, and optimize UI responsiveness.",
    salaryMin: 85000, salaryMax: 120000,
    perks: ["Hybrid work", "Meal vouchers", "Health insurance"],
    skills: [
      { slug: "ios", label: "iOS" },
      { slug: "swift", label: "Swift" },
      { slug: "rest-apis", label: "REST APIs" },
    ],
  },
  {
    id: "3a067372-168c-4599-a4f2-ad7d484e9661",
    title: "Corporate Culinary Operations Lead",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Direct campus dining operations, manage culinary staff, curate nutritious menu offerings, oversee food procurement, and maintain rigorous kitchen safety standards.",
    salaryMin: 45000, salaryMax: 65000,
    perks: ["Free meals", "Health insurance", "Team events"],
    skills: [
      { slug: "operations", label: "Operations" },
      { slug: "hospitality", label: "Hospitality" },
      { slug: "management", label: "Management" },
    ],
  },
  {
    id: "a37a72bc-3271-40f9-a442-ac474c8ca6eb",
    title: "Java Developer",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "INTERNSHIP",
    description: "Develop scalable enterprise web microservices in Java. Write clean REST endpoints, implement efficient SQL database queries, and contribute to continuous integration pipelines.",
    salaryMin: 30000, salaryMax: 40000,
    perks: ["Mentoring", "Learning budget"],
    skills: [
      { slug: "java", label: "Java" },
      { slug: "sql", label: "SQL" },
      { slug: "rest-apis", label: "REST APIs" },
    ],
  },
  {
    id: "7f711852-15b4-4b3b-b40b-72d42cec67df",
    title: "Ethical Hacker",
    location: "Harbin, China",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Conduct authorized security vulnerability assessments, execute security tests against infrastructure, and collaborate with software teams to remediate security risks.",
    salaryMin: 80000, salaryMax: 110000,
    perks: ["Remote first", "Conference budget"],
    skills: [
      { slug: "ethical-hacking", label: "Ethical Hacking" },
      { slug: "vulnerability-assessment", label: "Vulnerability Assessment" },
    ],
  },
  {
    id: "f2ca5359-c8fd-4413-a8ac-2acba8e5695f",
    title: "Junior SOC Analyst",
    location: "Beijing, China",
    companyName: "Google",
    contractType: "PART_TIME",
    description: "Monitor real-time security event logs, triage SIEM alerts, document incident tickets, and escalate verified security threats to senior SOC operations engineers.",
    salaryMin: 35000, salaryMax: 48000,
    perks: ["Flexible hours", "Training budget"],
    skills: [
      { slug: "soc-operations", label: "SOC Operations" },
      { slug: "siem", label: "SIEM" },
    ],
  },
  {
    id: "3b526e6b-d3f6-45ed-9358-75e0ecfd5b28",
    title: "Senior Cybersecurity Specialist",
    location: "San Francisco, USA",
    companyName: "Google",
    contractType: "FULL_TIME",
    description: "Lead enterprise security threat analysis, formulate strategic risk management frameworks, and deploy multi-layered defensive controls across cloud networks.",
    salaryMin: 140000, salaryMax: 180000,
    perks: ["Stock options", "Health insurance", "Hybrid work"],
    skills: [
      { slug: "cyber-security", label: "Cybersecurity" },
      { slug: "risk-assessment", label: "Risk Management" },
      { slug: "cloud-security", label: "Cloud Security" },
    ],
  },
];

interface NewCardSeed {
  companyName: string;
  sector: string;
  title: string;
  location: string;
  contractType: "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "TEMPORARY" | "FREELANCE";
  salaryMin: number;
  salaryMax: number;
  description: string;
  perks: string[];
  skills: Array<{ slug: string; label: string }>;
}

const NEW_JOB_CARDS: NewCardSeed[] = [
  {
    companyName: "Google",
    sector: "Software",
    title: "Machine Learning Engineer",
    location: "Mountain View, USA",
    contractType: "FULL_TIME",
    salaryMin: 145000, salaryMax: 185000,
    description: "Design, train, and deploy production-grade machine learning models. Optimize inference pipelines, implement feature stores, and collaborate with data engineering teams on scale.",
    perks: ["Hybrid work", "Stock options", "Health insurance", "Gym membership"],
    skills: [
      { slug: "python", label: "Python" },
      { slug: "machine-learning", label: "Machine Learning" },
      { slug: "tensorflow", label: "TensorFlow" },
      { slug: "sql", label: "SQL" },
      { slug: "docker", label: "Docker" },
    ],
  },
  {
    companyName: "Microsoft",
    sector: "Software",
    title: "Artificial Intelligence Engineer",
    location: "Redmond, USA",
    contractType: "FULL_TIME",
    salaryMin: 150000, salaryMax: 195000,
    description: "Build cutting-edge generative AI models and intelligent agent systems. Integrate Large Language Models (LLMs) with enterprise search engines and cloud services.",
    perks: ["Remote first", "Stock options", "Training budget", "Flexible hours"],
    skills: [
      { slug: "python", label: "Python" },
      { slug: "artificial-intelligence", label: "Artificial Intelligence" },
      { slug: "pytorch", label: "PyTorch" },
      { slug: "rest-apis", label: "REST APIs" },
    ],
  },
  {
    companyName: "Amazon Web Services",
    sector: "Software",
    title: "Cloud Security Engineer",
    location: "Seattle, USA",
    contractType: "FULL_TIME",
    salaryMin: 135000, salaryMax: 175000,
    description: "Architect and enforce security controls for multi-tenant cloud platforms. Automate IAM policy enforcement, manage encryption standards, and monitor cloud compliance.",
    perks: ["Hybrid work", "Health insurance", "Stock options"],
    skills: [
      { slug: "cloud-security", label: "Cloud Security" },
      { slug: "docker", label: "Docker" },
      { slug: "python", label: "Python" },
      { slug: "terraform", label: "Terraform" },
    ],
  },
  {
    companyName: "Cisco Systems",
    sector: "Software",
    title: "Network Security Engineer",
    location: "San Jose, USA",
    contractType: "FULL_TIME",
    salaryMin: 125000, salaryMax: 160000,
    description: "Configure and maintain enterprise firewalls, intrusion detection/prevention systems (IDS/IPS), and VPN gateways. Ensure high-availability network protection.",
    perks: ["Hybrid work", "Health insurance", "Gym membership"],
    skills: [
      { slug: "network-security", label: "Network Security" },
      { slug: "firewalls", label: "Firewalls" },
      { slug: "python", label: "Python" },
    ],
  },
  {
    companyName: "AdoptAJob Systems",
    sector: "Software",
    title: "Android Application Developer",
    location: "Berlin, Germany",
    contractType: "FULL_TIME",
    salaryMin: 75000, salaryMax: 95000,
    description: "Develop modern Android applications using Kotlin, Jetpack Compose, Coroutines, and Room. Implement robust client architectures and clean REST integrations.",
    perks: ["Flexible hours", "Training budget", "Meal vouchers", "Team events"],
    skills: [
      { slug: "kotlin", label: "Kotlin" },
      { slug: "android", label: "Android" },
      { slug: "jetpack-compose", label: "Jetpack Compose" },
      { slug: "rest-apis", label: "REST APIs" },
      { slug: "git", label: "Git" },
    ],
  },
  {
    companyName: "ByteDance",
    sector: "Software",
    title: "Full-Stack Software Developer",
    location: "Beijing, China",
    contractType: "FULL_TIME",
    salaryMin: 80000, salaryMax: 110000,
    description: "Develop end-to-end web applications with Vue.js/React on the frontend and Node.js/Go on the backend. Optimize system responsiveness and database query performance.",
    perks: ["Free meals", "Health insurance", "Gym membership"],
    skills: [
      { slug: "javascript", label: "JavaScript" },
      { slug: "typescript", label: "TypeScript" },
      { slug: "node-js", label: "Node.js" },
      { slug: "react", label: "React" },
      { slug: "sql", label: "SQL" },
    ],
  },
  {
    companyName: "Snowflake Technologies",
    sector: "Software",
    title: "Data Engineer",
    location: "San Mateo, USA",
    contractType: "FULL_TIME",
    salaryMin: 130000, salaryMax: 165000,
    description: "Construct robust data ingestion pipelines, build scalable ETL/ELT workflows, and design high-performance data warehouse schemas for analytical reporting.",
    perks: ["Stock options", "Health insurance", "Remote first"],
    skills: [
      { slug: "python", label: "Python" },
      { slug: "sql", label: "SQL" },
      { slug: "spark", label: "Apache Spark" },
      { slug: "docker", label: "Docker" },
    ],
  },
  {
    companyName: "GitLab Inc.",
    sector: "Software",
    title: "DevOps Engineer",
    location: "Remote",
    contractType: "FULL_TIME",
    salaryMin: 120000, salaryMax: 155000,
    description: "Automate CI/CD pipelines, manage Kubernetes clusters, enforce Infrastructure as Code (IaC), and improve developer productivity across hybrid cloud environments.",
    perks: ["100% Remote", "Flexible hours", "Home office budget"],
    skills: [
      { slug: "docker", label: "Docker" },
      { slug: "kubernetes", label: "Kubernetes" },
      { slug: "ci-cd", label: "CI/CD" },
      { slug: "python", label: "Python" },
      { slug: "terraform", label: "Terraform" },
    ],
  },
  {
    companyName: "Alibaba Cloud",
    sector: "Software",
    title: "Cloud Infrastructure Engineer",
    location: "Hangzhou, China",
    contractType: "FULL_TIME",
    salaryMin: 85000, salaryMax: 115000,
    description: "Design and maintain resilient cloud infrastructure, automate resource provisioning, optimize compute costs, and maintain 99.99% service availability.",
    perks: ["Meal vouchers", "Health insurance", "Stock options"],
    skills: [
      { slug: "cloud-infrastructure", label: "Cloud Infrastructure" },
      { slug: "terraform", label: "Terraform" },
      { slug: "linux", label: "Linux" },
      { slug: "docker", label: "Docker" },
    ],
  },
  {
    companyName: "CrowdStrike",
    sector: "Software",
    title: "Digital Forensics Analyst",
    location: "Austin, USA",
    contractType: "FULL_TIME",
    salaryMin: 115000, salaryMax: 150000,
    description: "Investigate digital security breaches, extract forensic artifacts from endpoints and memory, analyze malware payloads, and author technical incident reports.",
    perks: ["Remote first", "Health insurance", "Training budget"],
    skills: [
      { slug: "digital-forensics", label: "Digital Forensics" },
      { slug: "incident-response", label: "Incident Response" },
      { slug: "malware-analysis", label: "Malware Analysis" },
      { slug: "python", label: "Python" },
    ],
  },
  {
    companyName: "Siemens",
    sector: "Software",
    title: "IT Systems Administrator",
    location: "Munich, Germany",
    contractType: "FULL_TIME",
    salaryMin: 65000, salaryMax: 85000,
    description: "Administer server operating systems (Linux/Windows), manage virtualization infrastructure, perform routine backups, and enforce system security patches.",
    perks: ["Hybrid work", "Pension plan", "Flexible hours"],
    skills: [
      { slug: "linux", label: "Linux" },
      { slug: "windows-server", label: "Windows Server" },
      { slug: "vmware", label: "VMware" },
    ],
  },
  {
    companyName: "Oracle Corporation",
    sector: "Software",
    title: "Database Administrator",
    location: "Austin, USA",
    contractType: "FULL_TIME",
    salaryMin: 120000, salaryMax: 155000,
    description: "Ensure database health, execute performance tuning and query optimization, implement automated backup/recovery strategies, and maintain high availability.",
    perks: ["Hybrid work", "Stock options", "Health insurance"],
    skills: [
      { slug: "sql", label: "SQL" },
      { slug: "postgresql", label: "PostgreSQL" },
      { slug: "oracle-db", label: "Oracle Database" },
    ],
  },
  {
    companyName: "OpenAI Labs",
    sector: "Software",
    title: "Natural Language Processing Engineer",
    location: "San Francisco, USA",
    contractType: "FULL_TIME",
    salaryMin: 160000, salaryMax: 210000,
    description: "Research and implement state-of-the-art NLP algorithms, fine-tune transformer models, implement tokenizers, and build text processing pipelines.",
    perks: ["Stock options", "Full benefits", "Flexible work"],
    skills: [
      { slug: "python", label: "Python" },
      { slug: "nlp", label: "NLP" },
      { slug: "pytorch", label: "PyTorch" },
      { slug: "machine-learning", label: "Machine Learning" },
    ],
  },
  {
    companyName: "Tesla Motors",
    sector: "Software",
    title: "Computer Vision Engineer",
    location: "Palo Alto, USA",
    contractType: "FULL_TIME",
    salaryMin: 155000, salaryMax: 200000,
    description: "Develop real-time object detection and semantic segmentation algorithms for autonomous systems using OpenCV, PyTorch, and CUDA performance acceleration.",
    perks: ["Stock options", "Health insurance", "Gym membership"],
    skills: [
      { slug: "python", label: "Python" },
      { slug: "c-plus-plus", label: "C++" },
      { slug: "computer-vision", label: "Computer Vision" },
      { slug: "pytorch", label: "PyTorch" },
    ],
  },
  {
    companyName: "SAP SE",
    sector: "Software",
    title: "Software Quality Assurance Engineer",
    location: "Walldorf, Germany",
    contractType: "FULL_TIME",
    salaryMin: 65000, salaryMax: 82000,
    description: "Design comprehensive test plans, author automated end-to-end regression test suites, track defect lifecycles, and advocate for quality in agile sprint planning.",
    perks: ["Hybrid work", "Training budget", "Health insurance"],
    skills: [
      { slug: "qa-automation", label: "QA Automation" },
      { slug: "selenium", label: "Selenium" },
      { slug: "python", label: "Python" },
      { slug: "agile", label: "Agile" },
    ],
  },
  {
    companyName: "Deloitte Digital",
    sector: "Finance",
    title: "IT Risk and Compliance Analyst",
    location: "London, UK",
    contractType: "FULL_TIME",
    salaryMin: 70000, salaryMax: 90000,
    description: "Assess IT risks, audit corporate compliance against ISO 27001 and GDPR standards, conduct third-party vendor risk evaluations, and report to executive management.",
    perks: ["Hybrid work", "Pension plan", "Private healthcare"],
    skills: [
      { slug: "it-compliance", label: "IT Compliance" },
      { slug: "risk-assessment", label: "Risk Assessment" },
      { slug: "gdpr", label: "GDPR" },
    ],
  },
  {
    companyName: "Spotify Technology",
    sector: "Software",
    title: "Frontend React Developer",
    location: "Stockholm, Sweden",
    contractType: "FULL_TIME",
    salaryMin: 70000, salaryMax: 90000,
    description: "Craft responsive, performant web interfaces for music discovery. Collaborate with UI/UX designers, leverage TypeScript and React, and optimize frontend bundle sizes.",
    perks: ["Flexible hours", "Learning budget", "Wellness allowance"],
    skills: [
      { slug: "react", label: "React" },
      { slug: "typescript", label: "TypeScript" },
      { slug: "javascript", label: "JavaScript" },
    ],
  },
  {
    companyName: "Cloudflare",
    sector: "Software",
    title: "Site Reliability Engineer (SRE)",
    location: "London, UK",
    contractType: "FULL_TIME",
    salaryMin: 95000, salaryMax: 130000,
    description: "Apply software engineering practices to infrastructure operations. Maintain Service Level Objectives (SLOs), automate system recovery, and lead post-mortem analysis.",
    perks: ["Remote first", "Stock options", "Health insurance"],
    skills: [
      { slug: "sre", label: "Site Reliability Engineering" },
      { slug: "go", label: "Go" },
      { slug: "python", label: "Python" },
      { slug: "kubernetes", label: "Kubernetes" },
    ],
  },
  {
    companyName: "Bosch Group",
    sector: "Software",
    title: "Embedded Systems Software Engineer",
    location: "Stuttgart, Germany",
    contractType: "FULL_TIME",
    salaryMin: 72000, salaryMax: 92000,
    description: "Develop low-level C/C++ firmware for automotive microcontroller units. Implement real-time operating system (RTOS) tasks and verify hardware peripheral drivers.",
    perks: ["Hybrid work", "Company pension", "Training budget"],
    skills: [
      { slug: "c-lang", label: "C" },
      { slug: "c-plus-plus", label: "C++" },
      { slug: "embedded-systems", label: "Embedded Systems" },
    ],
  },
  {
    companyName: "Stripe",
    sector: "Finance",
    title: "Technical Product Manager",
    location: "Dublin, Ireland",
    contractType: "FULL_TIME",
    salaryMin: 90000, salaryMax: 125000,
    description: "Define product requirements for payment API infrastructure. Partner with engineering teams to prioritize feature backlogs and deliver high-impact developer experiences.",
    perks: ["Stock options", "Health insurance", "Flexible hours"],
    skills: [
      { slug: "product-management", label: "Product Management" },
      { slug: "agile", label: "Agile" },
      { slug: "rest-apis", label: "REST APIs" },
      { slug: "sql", label: "SQL" },
    ],
  },
];

async function ensureTag(prisma: PrismaClient, type: "SKILL" | "LOCATION" | "SECTOR" | "CONTRACT", slug: string, label: string): Promise<number> {
  const existing = await prisma.tag.findUnique({
    where: { type_slug: { type, slug } },
  });
  if (existing) return existing.id;
  const created = await prisma.tag.create({
    data: { type, slug, label },
  });
  return created.id;
}

async function ensureCompanyAndRecruiter(prisma: PrismaClient, name: string, sector: string) {
  let company = await prisma.company.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  if (!company) {
    company = await prisma.company.create({
      data: { name, sector },
    });
  } else if (company.name !== name) {
    company = await prisma.company.update({
      where: { id: company.id },
      data: { name },
    });
  }

  let recruiter = await prisma.user.findFirst({
    where: { companyId: company.id, role: "RECRUITER" },
  });
  if (!recruiter) {
    recruiter = await prisma.user.create({
      data: {
        email: `hr@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
        passwordHash: "$2b$10$abcdefghijklmnopqrstuu", // Dummy hash for demo user
        role: "RECRUITER",
        displayName: `${name} Talent Acquisition`,
        companyId: company.id,
        privacyConsentAt: new Date(),
        privacyNoticeVersion: "1.0",
        ageConfirmed: true,
        privacyAccepted: true,
      },
    });
  }
  return { company, recruiter };
}

async function run() {
  const url = process.env.DATABASE_URL || "postgresql://adoptajob:local-only@localhost:5432/adoptajob";
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    console.log("Starting job cards update and seeding script...");

    // 1. Update Existing Cards
    let updatedCount = 0;
    for (const update of EXISTING_CARD_UPDATES) {
      const existing = await prisma.card.findUnique({
        where: { id: update.id },
      });
      if (existing) {
        const { company } = await ensureCompanyAndRecruiter(prisma, update.companyName, "Software");
        await prisma.card.update({
          where: { id: update.id },
          data: {
            title: update.title,
            location: update.location,
            companyId: company.id,
            contractType: update.contractType,
            description: update.description,
            salaryMin: update.salaryMin,
            salaryMax: update.salaryMax,
            perks: update.perks ?? [],
          },
        });

        // Update card tags
        await prisma.cardTag.deleteMany({ where: { cardId: update.id } });
        for (const skill of update.skills) {
          const tagId = await ensureTag(prisma, "SKILL", skill.slug, skill.label);
          await prisma.cardTag.create({
            data: { cardId: update.id, tagId },
          }).catch(() => {});
        }
        updatedCount++;
      }
    }
    console.log(`Updated ${updatedCount} existing job cards.`);

    // 2. Add New Job Cards
    let createdCount = 0;
    for (const seed of NEW_JOB_CARDS) {
      const { company, recruiter } = await ensureCompanyAndRecruiter(prisma, seed.companyName, seed.sector);

      // Check if card with exact title and company already exists
      const existingCard = await prisma.card.findFirst({
        where: { companyId: company.id, title: seed.title },
      });

      if (!existingCard) {
        const card = await prisma.card.create({
          data: {
            companyId: company.id,
            createdById: recruiter.id,
            kind: "JOB",
            status: "PUBLISHED",
            title: seed.title,
            description: seed.description,
            location: seed.location,
            contractType: seed.contractType,
            salaryMin: seed.salaryMin,
            salaryMax: seed.salaryMax,
            salaryCurrency: "USD",
            perks: seed.perks,
            publishedAt: new Date(),
          },
        });

        for (const skill of seed.skills) {
          const tagId = await ensureTag(prisma, "SKILL", skill.slug, skill.label);
          await prisma.cardTag.create({
            data: { cardId: card.id, tagId },
          }).catch(() => {});
        }
        createdCount++;
      }
    }
    console.log(`Added ${createdCount} new professional job cards.`);

    // Total active cards count
    const totalCards = await prisma.card.count({ where: { status: "PUBLISHED" } });
    console.log(`Total published job cards in database now: ${totalCards}`);
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
