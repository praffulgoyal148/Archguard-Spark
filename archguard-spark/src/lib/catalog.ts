import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Archive,
  BarChart3,
  Boxes,
  Cloud,
  Container,
  Cpu,
  Database,
  FileKey,
  Gauge,
  Globe,
  HardDrive,
  Key,
  Layers,
  Lock,
  MessageSquare,
  Network,
  Radio,
  Route,
  Scale,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Signal,
  Split,
  Timer,
  Users,
  Waves,
  Workflow,
  Zap,
} from "lucide-react";

export type CloudId = "aws" | "azure" | "gcp";

/** Capability tags consumed by the deterministic rule engine. */
export type Capability =
  | "client"
  | "dns"
  | "cdn"
  | "waf"
  | "load-balancer"
  | "reverse-proxy"
  | "api-gateway"
  | "compute"
  | "container"
  | "serverless"
  | "autoscaling"
  | "cache"
  | "database"
  | "managed-database"
  | "sql"
  | "nosql"
  | "warehouse"
  | "search"
  | "object-storage"
  | "storage"
  | "block-storage"
  | "archive"
  | "queue"
  | "pubsub"
  | "streaming"
  | "event-bus"
  | "etl"
  | "data-lake"
  | "data-catalog"
  | "bi"
  | "analytics"
  | "ai"
  | "ml"
  | "auth"
  | "secrets"
  | "encryption"
  | "network"
  | "private-network"
  | "monitoring"
  | "tracing"
  | "replication"
  | "read-replica"
  | "health-check"
  | "failover";

export interface ServiceDef {
  id: string;
  name: string;
  category: string;
  icon: LucideIcon;
  iconUrl?: string;
  caps: Capability[];
  note?: string;
  /** Optional hints used by architecture review and boundary-aware layout. */
  recommendedBoundaries?: string[];
  relationships?: { to: Capability[]; mode: "sync" | "async" | "data" }[];
}

export interface CloudDef {
  id: CloudId;
  name: string;
  short: string;
  colorVar: string;
  categories: { name: string; services: ServiceDef[] }[];
}

export function getBoundaryLabel(kind: BoundaryKind, cloud?: CloudId): string {
  if (kind === "vpc") {
    if (cloud === "azure") return "Virtual Network (VNet)";
    if (cloud === "aws") return "VPC";
    return "Virtual Network";
  }

  return BOUNDARY_KINDS.find((b) => b.id === kind)?.label ?? kind;
}

const s = (
  id: string,
  name: string,
  category: string,
  icon: LucideIcon,
  caps: Capability[],
  metadata?: Pick<ServiceDef, "note" | "recommendedBoundaries" | "relationships">,
): ServiceDef => ({ id, name, category, icon, caps, ...metadata });

export const CLOUDS: Record<CloudId, CloudDef> = {
  aws: {
    id: "aws",
    name: "Amazon Web Services",
    short: "AWS",
    colorVar: "var(--aws)",
    categories: [
      {
        name: "Compute",
        services: [
          s("ec2", "EC2", "Compute", Server, ["compute"]),
          s("lambda", "Lambda", "Compute", Zap, ["serverless", "compute"]),
          s("ecs", "ECS", "Compute", Container, ["container", "compute"]),
          s("eks", "EKS", "Compute", Boxes, ["container", "compute"]),
          s("fargate", "Fargate", "Compute", Cpu, ["container", "compute"]),
          s("asg", "Auto Scaling", "Compute", Scale, ["autoscaling"]),
          s("autoscaling-group", "Auto Scaling Group", "Compute", Scale, ["autoscaling"]),
          s("aws-batch", "AWS Batch", "Compute", Server, ["compute", "autoscaling"]),
          s("elastic-beanstalk", "Elastic Beanstalk", "Compute", Cloud, ["compute"]),
          s("app-runner", "App Runner", "Compute", Container, ["container", "compute"]),
          s("lightsail", "Lightsail", "Compute", Server, ["compute"]),
          s("outposts", "Outposts", "Compute", Server, ["compute", "private-network"]),
          s("parallelcluster", "ParallelCluster", "Compute", Boxes, ["compute"]),
        ],
      },
      {
        name: "Networking",
        services: [
          s("vpc", "VPC", "Networking", Network, ["network", "private-network"]),
          s("cloudfront", "CloudFront", "Networking", Globe, ["cdn"]),
          s("apigw", "API Gateway", "Networking", Workflow, ["api-gateway"]),
          s("subnet", "Subnet", "Networking", Split, ["network"]),
          s("igw", "Internet Gateway", "Networking", Globe, ["network"]),
          s("nat", "NAT Gateway", "Networking", Network, ["network"]),
          s("alb", "ALB", "Networking", Scale, ["load-balancer"]),
          s("nlb", "NLB", "Networking", Scale, ["load-balancer"]),
          s("elb", "Elastic Load Balancing", "Networking", Scale, ["load-balancer", "health-check", "failover"]),
          s("reverse-proxy", "Reverse Proxy", "Networking", Route, ["reverse-proxy", "load-balancer"]),
          s("route53", "Route 53", "Networking", Route, ["dns"]),
          s("transit-gateway", "Transit Gateway", "Networking", Network, ["network"]),
          s("target-group", "Target Group", "Networking", Split, ["load-balancer"]),
          s("kubernetes-ingress", "Ingress", "Networking", Route, ["reverse-proxy", "load-balancer"]),
          s("availability-zone", "Availability Zone", "Networking", Globe, ["network", "failover"]),
          s("private-link", "PrivateLink", "Networking", Network, ["private-network"]),
          s("vpc-endpoints", "VPC Endpoints", "Networking", Network, ["private-network"]),
          s("route53-resolver", "Route 53 Resolver", "Networking", Route, ["dns", "private-network"]),
          s("network-firewall", "Network Firewall", "Networking", Shield, ["waf", "private-network"]),
          s("cloud-wan", "Cloud WAN", "Networking", Network, ["network"]),
          s("direct-connect", "Direct Connect", "Networking", Network, ["network"]),
          s("vpc-peering", "VPC Peering", "Networking", Network, ["network"]),
        ],
      },
      {
        name: "Storage",
        services: [
          s("s3", "S3", "Storage", Archive, ["object-storage"]),
          s("ebs", "EBS", "Storage", HardDrive, ["block-storage"]),
          s("efs", "EFS", "Storage", HardDrive, ["block-storage"]),
          s("glacier", "Glacier", "Storage", Archive, ["archive"]),
          s("s3-bucket", "S3 Bucket", "Storage", Archive, ["object-storage"]),
          s("s3-object", "S3 Object", "Storage", Archive, ["object-storage"]),
          s("fsx", "FSx", "Storage", HardDrive, ["storage", "block-storage"]),
          s("fsx-for-lustre", "FSx for Lustre", "Storage", HardDrive, ["storage", "block-storage"]),
          s("fsx-for-windows", "FSx for Windows File Server", "Storage", HardDrive, ["storage", "block-storage"]),
          s("storage-gateway", "Storage Gateway", "Storage", HardDrive, ["storage"]),
          s("ebs-snapshot", "EBS Snapshot", "Storage", Archive, ["block-storage", "archive"]),
          s("aws-backup", "AWS Backup", "Storage", Archive, ["storage", "archive"]),
        ],
      },
      {
        name: "Database",
        services: [
          s("rds", "RDS (SQL)", "Database", Database, ["database", "managed-database", "sql", "read-replica", "replication"]),
          s("aurora", "Aurora (SQL)", "Database", Database, ["database", "managed-database", "sql", "read-replica", "replication"]),
          s("dynamodb", "DynamoDB", "Database", Layers, ["database", "nosql"]),
          s("elasticache", "ElastiCache", "Database", Gauge, ["cache"]),
          s("redshift", "Redshift", "Database", Database, ["database", "warehouse"]),
          s("rds-proxy", "RDS Proxy", "Database", Network, ["database", "managed-database"]),
          s("rds-read-replica", "RDS Read Replica", "Database", Database, ["database", "read-replica", "replication"]),
          s("rds-multi-az", "RDS Multi-AZ", "Database", Database, ["database", "managed-database", "failover"]),
          s("dax", "DynamoDB Accelerator (DAX)", "Database", Gauge, ["cache", "database"]),
          s("documentdb", "DocumentDB", "Database", Database, ["database", "nosql"]),
          s("keyspaces", "Keyspaces for Apache Cassandra", "Database", Database, ["database", "nosql"]),
          s("neptune", "Neptune", "Database", Database, ["database", "nosql"]),
          s("timestream", "Timestream", "Database", Database, ["database", "analytics"]),
          s("memorydb", "MemoryDB for Redis", "Database", Gauge, ["database", "cache"]),
          s("aurora-serverless", "Aurora Serverless", "Database", Database, ["database", "managed-database", "serverless", "sql"]),
          s("rds-custom", "RDS Custom", "Database", Database, ["database", "managed-database", "sql"]),
        ],
      },
      {
        name: "Integration",
        services: [
          s("sqs", "SQS", "Integration", MessageSquare, ["queue"]),
          s("sns", "SNS", "Integration", Radio, ["pubsub"]),
          s("eventbridge", "EventBridge", "Integration", Workflow, ["pubsub"]),
          s("event-bus", "Event Bus", "Integration", Workflow, ["event-bus", "pubsub"]),
          s("stepfunctions", "Step Functions", "Integration", Workflow, ["serverless"]),
          s("msk", "MSK", "Integration", Waves, ["streaming"]),
          s("appsync", "AppSync", "Integration", Workflow, ["api-gateway"]),
          s("appflow", "AppFlow", "Integration", Workflow, ["etl"]),
          s("amazon-mq", "Amazon MQ", "Integration", MessageSquare, ["queue"]),
          s("transfer-family", "Transfer Family", "Integration", Network, ["storage", "network"]),
          s("eventbridge-pipes", "EventBridge Pipes", "Integration", Workflow, ["event-bus"]),
          s("simple-workflow-service", "Simple Workflow Service", "Integration", Workflow, ["queue"]),
        ],
      },
      {
        name: "API & Application Integration",
        services: [
          s("api-rest", "API Gateway REST API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("api-http", "API Gateway HTTP API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("api-websocket", "API Gateway WebSocket API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("api-endpoint", "API Gateway Endpoint", "API & Application Integration", Route, ["api-gateway"]),
          s("lambda-integration", "Lambda Integration", "API & Application Integration", Zap, ["api-gateway", "serverless"]),
          s("api-authentication", "API Gateway Authentication", "API & Application Integration", ShieldCheck, ["api-gateway", "auth"]),
          s("api-authorizer", "API Gateway Authorizer", "API & Application Integration", ShieldCheck, ["api-gateway", "auth"]),
          s("api-mapping", "API Gateway Mapping", "API & Application Integration", Split, ["api-gateway"]),
          s("api-cache", "API Gateway Cache", "API & Application Integration", Gauge, ["api-gateway", "cache"]),
        ],
      },
      {
        name: "Containers & Kubernetes",
        services: [
          s("ecr-container", "Elastic Container Registry (ECR)", "Containers & Kubernetes", Archive, ["container", "object-storage"]),
          s("kubernetes-cluster", "Kubernetes Cluster", "Containers & Kubernetes", Boxes, ["container"]),
          s("kubernetes-pod", "Kubernetes Pod", "Containers & Kubernetes", Container, ["container"]),
          s("kubernetes-service", "Kubernetes Service", "Containers & Kubernetes", Network, ["container", "network"]),
          s("kubernetes-ingress-resource", "Kubernetes Ingress", "Containers & Kubernetes", Route, ["container", "reverse-proxy"]),
          s("alb-ingress", "ALB Ingress", "Containers & Kubernetes", Scale, ["container", "load-balancer"]),
          s("replicaset", "Kubernetes ReplicaSet", "Containers & Kubernetes", Boxes, ["container", "autoscaling"]),
          s("cluster-autoscaler", "Cluster Autoscaler", "Containers & Kubernetes", Scale, ["container", "autoscaling"]),
          s("kubernetes-node", "Kubernetes Node", "Containers & Kubernetes", Server, ["container", "compute"]),
        ],
      },
      {
        name: "Caching",
        services: [
          s("redis", "ElastiCache for Redis", "Caching", Gauge, ["cache"]),
          s("memcached", "ElastiCache for Memcached", "Caching", Gauge, ["cache"]),
          s("cloudfront-cache", "CloudFront Cache", "Caching", Globe, ["cache", "cdn"]),
        ],
      },
      {
        name: "Security",
        services: [
          s("iam", "IAM", "Security", ShieldCheck, ["auth"]),
          s("cognito", "Cognito", "Security", Users, ["auth"]),
          s("kms", "KMS", "Security", Key, ["encryption"]),
          s("secrets", "Secrets Manager", "Security", FileKey, ["secrets"]),
          s("waf", "WAF", "Security", Shield, ["waf"]),
          s("shield", "Shield", "Security", ShieldCheck, ["waf"]),
          s("guardduty", "GuardDuty", "Security", Shield, ["monitoring"]),
          s("iam-user", "IAM User", "Security", Users, ["auth"]),
          s("iam-role", "IAM Role", "Security", ShieldCheck, ["auth"]),
          s("iam-policy", "IAM Policy", "Security", FileKey, ["auth"]),
          s("cognito-user-pool", "Cognito User Pool", "Security", Users, ["auth"]),
          s("cognito-identity-pool", "Cognito Identity Pool", "Security", Users, ["auth"]),
          s("security-group", "EC2 Security Group", "Security", Lock, ["private-network"]),
          s("network-acl", "Network ACL (NACL)", "Security", Lock, ["private-network"]),
          s("security-hub", "Security Hub", "Security", ShieldCheck, ["monitoring"]),
          s("inspector", "Inspector", "Security", Shield, ["monitoring"]),
          s("macie", "Macie", "Security", Shield, ["monitoring"]),
          s("certificate-manager", "Certificate Manager", "Security", FileKey, ["encryption"]),
          s("firewall-manager", "Firewall Manager", "Security", Shield, ["waf"]),
          s("detective", "Detective", "Security", Shield, ["monitoring"]),
          s("audit-manager", "Audit Manager", "Security", ShieldCheck, ["monitoring"]),
          s("iam-identity-center", "IAM Identity Center", "Security", Users, ["auth"]),
          s("verified-permissions", "Verified Permissions", "Security", ShieldCheck, ["auth"]),
        ],
      },
      {
        name: "Monitoring",
        services: [
          s("cloudwatch-logs", "CloudWatch Logs", "Monitoring", Archive, ["monitoring"]),
          s("cloudwatch-metrics", "CloudWatch Metrics", "Monitoring", BarChart3, ["monitoring"]),
          s("cloudwatch-alarms", "CloudWatch Alarms", "Monitoring", Activity, ["monitoring"]),
          s("cloudwatch-synthetics", "CloudWatch Synthetics", "Monitoring", Activity, ["monitoring", "health-check"]),
        ],
      },
      {
        name: "CDN & Edge",
        services: [
          s("globalaccelerator", "Global Accelerator", "CDN & Edge", Globe, ["network"]),
        ],
      },
      {
        name: "DevOps",
        services: [
          s("codepipeline", "CodePipeline", "DevOps", Workflow, ["compute"]),
          s("codebuild", "CodeBuild", "DevOps", Cpu, ["compute"]),
          s("codedeploy", "CodeDeploy", "DevOps", Cloud, ["compute"]),
          s("ecr", "ECR", "DevOps", Archive, ["object-storage"]),
          s("cloudformation", "CloudFormation", "DevOps", Layers, ["compute"]),
          s("cdk", "CDK", "DevOps", Layers, ["compute"]),
        ],
      },
      {
        name: "Analytics",
        services: [
          s("athena", "Athena", "Analytics", Database, ["database", "warehouse"]),
          s("glue", "Glue ETL", "Analytics", Layers, ["compute", "etl", "data-catalog"]),
          s("datalake", "S3 Data Lake", "Analytics", Archive, ["object-storage", "data-lake"]),
          s("datacatalog", "Glue Data Catalog", "Analytics", Layers, ["data-catalog"]),
          s("kinesis", "Kinesis", "Analytics", Waves, ["streaming"]),
          s("emr", "EMR", "Analytics", Server, ["compute"]),
          s("redshift-analytics", "Redshift", "Analytics", Database, ["database"]),
          s("quicksight", "QuickSight", "Analytics", BarChart3, ["bi"]),
          s("kinesis-data-streams", "Kinesis Data Streams", "Analytics", Waves, ["streaming"]),
          s("kinesis-firehose", "Kinesis Data Firehose", "Analytics", Waves, ["streaming"]),
          s("glue-crawler", "Glue Crawler", "Analytics", Layers, ["etl", "data-catalog"]),
          s("glue-etl", "Glue ETL", "Analytics", Layers, ["etl"]),
          s("redshift-spectrum", "Redshift Spectrum", "Analytics", Database, ["database", "warehouse"]),
          s("lake-formation", "Lake Formation", "Analytics", Layers, ["data-lake", "data-catalog"]),
          s("managed-flink", "Managed Service for Apache Flink", "Analytics", Waves, ["streaming", "analytics"]),
          s("datazone", "DataZone", "Analytics", Layers, ["data-catalog"]),
          s("finspace", "FinSpace", "Analytics", Database, ["analytics"]),
          s("clean-rooms", "Clean Rooms", "Analytics", Database, ["analytics"]),
        ],
      },
      {
        name: "AI / ML",
        services: [
          s("bedrock", "Bedrock", "AI / ML", Cpu, ["compute", "ai"]),
          s("sagemaker", "SageMaker", "AI / ML", Server, ["compute", "ai"]),
          s("knowledgebases", "Knowledge Bases", "AI / ML", Database, ["database"]),
          s("aiagents", "AI Agents", "AI / ML", Users, ["compute", "ai"]),
          s("comprehend", "Comprehend", "AI / ML", Cpu, ["ai", "ml"]),
          s("rekognition", "Rekognition", "AI / ML", Cpu, ["ai", "ml"]),
          s("textract", "Textract", "AI / ML", Cpu, ["ai", "ml"]),
          s("transcribe", "Transcribe", "AI / ML", Radio, ["ai", "ml"]),
          s("polly", "Polly", "AI / ML", Radio, ["ai", "ml"]),
          s("personalize", "Personalize", "AI / ML", Cpu, ["ai", "ml"]),
          s("kendra", "Kendra", "AI / ML", Database, ["ai", "search"]),
          s("lex", "Lex", "AI / ML", MessageSquare, ["ai", "ml"]),
          s("translate", "Translate", "AI / ML", Cpu, ["ai", "ml"]),
          s("bedrock-guardrails", "Bedrock Guardrails", "AI / ML", ShieldCheck, ["ai", "ml"]),
        ],
      },
      {
        name: "Messaging",
        services: [
          s("messaging-sqs-standard", "SQS Standard Queue", "Messaging", MessageSquare, ["queue"]),
          s("messaging-sqs-fifo", "SQS FIFO Queue", "Messaging", MessageSquare, ["queue"]),
          s("messaging-sns-topic", "SNS Topic", "Messaging", Radio, ["pubsub"]),
          s("messaging-amazon-mq", "Amazon MQ Broker", "Messaging", MessageSquare, ["queue"]),
          s("messaging-kinesis", "Kinesis Data Streams", "Messaging", Waves, ["streaming", "pubsub"]),
          s("messaging-msk", "Amazon MSK Cluster", "Messaging", Waves, ["streaming"]),
        ],
      },
      {
        name: "Management",
        services: [
          s("cloudwatch-management", "CloudWatch", "Management", BarChart3, ["monitoring"]),
          s("systems-manager", "Systems Manager", "Management", Settings, ["compute"]),
          s("cloudtrail", "CloudTrail", "Management", Activity, ["monitoring"]),
          s("config", "AWS Config", "Management", Activity, ["monitoring"]),
          s("organizations", "AWS Organizations", "Management", Users, ["auth"]),
          s("control-tower", "Control Tower", "Management", Settings, ["monitoring"]),
          s("service-catalog", "Service Catalog", "Management", Layers, ["compute"]),
          s("trusted-advisor", "Trusted Advisor", "Management", ShieldCheck, ["monitoring"]),
          s("health-dashboard", "AWS Health Dashboard", "Management", Activity, ["health-check"]),
          s("cloudformation-stacksets", "CloudFormation StackSets", "Management", Layers, ["compute"]),
          s("systems-manager-opscenter", "Systems Manager OpsCenter", "Management", Settings, ["monitoring"]),
        ],
      },
      {
        name: "Observability",
        services: [
          s("cloudwatch-observability", "CloudWatch", "Observability", BarChart3, ["monitoring"]),
          s("xray", "X-Ray", "Observability", Activity, ["tracing"]),
          s("opensearch", "OpenSearch", "Observability", Database, ["database", "search"]),
          s("managed-grafana", "Amazon Managed Grafana", "Observability", BarChart3, ["monitoring"]),
          s("managed-prometheus", "Amazon Managed Service for Prometheus", "Observability", Activity, ["monitoring"]),
          s("application-signals", "CloudWatch Application Signals", "Observability", Activity, ["monitoring", "tracing"]),
          s("cloudwatch-rum", "CloudWatch RUM", "Observability", Activity, ["monitoring"]),
          s("devops-guru", "DevOps Guru", "Observability", Activity, ["monitoring"]),
          s("otel-collector", "AWS Distro for OpenTelemetry", "Observability", Activity, ["tracing", "monitoring"]),
        ],
      },
      {
        name: "Migration",
        services: [
          s("dms", "DMS", "Migration", Database, ["network"]),
          s("datasync", "DataSync", "Migration", HardDrive, ["network"]),
          s("migrationhub", "Migration Hub", "Migration", Globe, ["network"]),
          s("directconnect", "Direct Connect", "Migration", Network, ["network"]),
        ],
      },
      {
        name: "CDN & DNS",
        services: [
          s("hosted-zone", "Route 53 Hosted Zone", "CDN & DNS", Globe, ["dns"]),
          s("dns-record", "Route 53 Record", "CDN & DNS", Route, ["dns"]),
        ],
      },
      {
        name: "Clients",
        services: [
          s("users", "Users", "Clients", Users, ["client"]),
          s("mobile", "Mobile App", "Clients", Signal, ["client"]),
        ],
      },
    ],
  },
  azure: {
    id: "azure",
    name: "Microsoft Azure",
    short: "Azure",
    colorVar: "var(--azure)",
    categories: [
      {
        name: "Compute",
        services: [
          s("vm", "Virtual Machines", "Compute", Server, ["compute"]),
          s("functions", "Functions", "Compute", Zap, ["serverless", "compute"]),
          s("appservice", "App Service", "Compute", Cloud, ["compute"]),
          s("static-web-apps", "Static Web Apps", "Compute", Cloud, ["client", "compute"]),
          s("aks", "AKS", "Compute", Boxes, ["container", "compute"]),
          s("aci", "Container Instances", "Compute", Container, ["container", "compute"]),
          s("vmss", "VM Scale Sets", "Compute", Scale, ["autoscaling"]),
          s("containerapps", "Container Apps", "Compute", Container, ["container", "compute"]),
          s("azure-batch", "Azure Batch", "Compute", Server, ["compute", "autoscaling"]),
          s("azure-spring-apps", "Azure Spring Apps", "Compute", Cloud, ["compute"]),
          s("azure-virtual-desktop", "Azure Virtual Desktop", "Compute", Server, ["compute"]),
          s("azure-service-fabric", "Service Fabric", "Compute", Boxes, ["container", "compute"]),
          s("azure-dedicated-host", "Dedicated Host", "Compute", Server, ["compute"]),
        ],
      },
      {
        name: "Networking",
        services: [
          s("vnet", "Virtual Network", "Networking", Network, ["network", "private-network"]),
          s("subnet", "Subnet", "Networking", Split, ["network"]),
          s("dns", "Azure DNS", "Networking", Route, ["dns"]),
          s("cdn", "Azure CDN", "Networking", Globe, ["cdn"]),
          s("apim", "API Management", "Networking", Workflow, ["api-gateway"]),
          s("appgw", "Application Gateway", "Networking", Scale, ["load-balancer", "waf"]),
          s("reverse-proxy", "Reverse Proxy", "Networking", Route, ["reverse-proxy", "load-balancer"]),
          s("frontdoor", "Front Door", "Networking", Globe, ["cdn", "load-balancer"]),
          s("vpngw", "VPN Gateway", "Networking", Network, ["network"]),
          s("expressroute", "ExpressRoute", "Networking", Network, ["network"]),
          s("loadbalancer", "Azure Load Balancer", "Networking", Scale, ["load-balancer"]),
          s("trafficmanager", "Traffic Manager", "Networking", Route, ["dns", "load-balancer"]),
          s("azure-availability-zone", "Availability Zone", "Networking", Globe, ["network", "failover"]),
          s("azure-nat-gateway", "NAT Gateway", "Networking", Network, ["network"]),
          s("azure-virtual-wan", "Virtual WAN", "Networking", Network, ["network"]),
          s("azure-bastion", "Azure Bastion", "Networking", ShieldCheck, ["private-network"]),
          s("azure-private-dns", "Private DNS", "Networking", Route, ["dns", "private-network"]),
          s("azure-network-watcher", "Network Watcher", "Networking", Activity, ["network", "monitoring"]),
          s("azure-public-ip", "Public IP Address", "Networking", Globe, ["network"]),
        ],
      },
      {
        name: "Storage",
        services: [
          s("blob", "Blob Storage", "Storage", Archive, ["object-storage"]),
          s("disk", "Managed Disks", "Storage", HardDrive, ["block-storage"]),
          s("files", "Azure Files", "Storage", HardDrive, ["block-storage"]),
          s("archive-tier", "Archive Storage", "Storage", Archive, ["archive"]),
          s("datalake", "Data Lake Storage", "Storage", Database, ["object-storage"]),
          s("azure-storage-account", "Storage Account", "Storage", Archive, ["object-storage"]),
          s("azure-blob-object", "Blob Object", "Storage", Archive, ["object-storage"]),
          s("azure-backup", "Azure Backup", "Storage", Archive, ["storage", "archive"]),
          s("azure-netapp-files", "Azure NetApp Files", "Storage", HardDrive, ["storage", "block-storage"]),
          s("azure-data-box-storage", "Data Box", "Storage", HardDrive, ["storage"]),
          s("azure-managed-lustre", "Azure Managed Lustre", "Storage", HardDrive, ["storage", "block-storage"]),
          s("azure-file-sync", "Azure File Sync", "Storage", HardDrive, ["storage"]),
          s("azure-storage-mover", "Storage Mover", "Storage", HardDrive, ["storage", "network"]),
        ],
      },
      {
        name: "Database",
        services: [
          s("sqldb", "Azure SQL", "Database", Database, ["database", "managed-database", "sql", "read-replica", "replication"]),
          s("pgflex", "PostgreSQL Flexible", "Database", Database, ["database", "managed-database"]),
          s("mysql", "MySQL Flexible", "Database", Database, ["database", "managed-database"]),
          s("cosmos", "Cosmos DB", "Database", Layers, ["database", "nosql", "replication"]),
          s("rediscache", "Azure Cache for Redis", "Database", Gauge, ["cache"]),
          s("azure-sql-replica", "Azure SQL Read Replica", "Database", Database, ["database", "read-replica", "replication"]),
          s("azure-sql-managed-instance", "SQL Managed Instance", "Database", Database, ["database", "managed-database", "sql"]),
          s("azure-managed-redis", "Azure Managed Redis", "Database", Gauge, ["database", "cache"]),
          s("azure-synapse-db", "Synapse Analytics", "Database", Database, ["database", "warehouse"]),
          s("azure-table-storage", "Azure Table Storage", "Database", Layers, ["database", "nosql"]),
          s("azure-cosmos-cassandra", "Cosmos DB for Apache Cassandra", "Database", Layers, ["database", "nosql"]),
          s("azure-data-explorer-db", "Azure Data Explorer", "Database", Database, ["database", "analytics"]),
        ],
      },
      {
        name: "Integration",
        services: [
          s("servicebus", "Service Bus", "Integration", MessageSquare, ["queue"]),
          s("eventgrid", "Event Grid", "Integration", Radio, ["pubsub"]),
          s("eventhubs", "Event Hubs", "Integration", Waves, ["streaming"]),
          s("eventbus", "Event Bus", "Integration", Workflow, ["event-bus", "pubsub"]),
          s("logicapps", "Logic Apps", "Integration", Workflow, ["serverless"]),
          s("queuestorage", "Queue Storage", "Integration", MessageSquare, ["queue"]),
          s("azure-api-center", "Azure API Center", "Integration", Workflow, ["api-gateway"]),
          s("azure-relay", "Azure Relay", "Integration", Network, ["queue", "network"]),
          s("azure-app-configuration", "App Configuration", "Integration", Settings, ["compute"]),
          s("azure-service-connector", "Service Connector", "Integration", Network, ["network"]),
          s("azure-data-share", "Data Share", "Integration", Workflow, ["etl"]),
          s("azure-durable-functions", "Durable Functions", "Integration", Workflow, ["serverless"]),
        ],
      },
      {
        name: "API & Application Integration",
        services: [
          s("azure-rest-api", "API Management REST API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("azure-http-api", "API Management HTTP API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("azure-websocket-api", "API Management WebSocket API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("azure-api-endpoint", "API Management Endpoint", "API & Application Integration", Route, ["api-gateway"]),
          s("azure-api-authorizer", "API Management Authorizer", "API & Application Integration", ShieldCheck, ["api-gateway", "auth"]),
          s("azure-api-policy", "API Management Policy", "API & Application Integration", FileKey, ["api-gateway"]),
          s("azure-api-cache", "API Management Cache", "API & Application Integration", Gauge, ["api-gateway", "cache"]),
        ],
      },
      {
        name: "Containers & Kubernetes",
        services: [
          s("azure-kubernetes-cluster", "Kubernetes Cluster", "Containers & Kubernetes", Boxes, ["container"]),
          s("azure-kubernetes-pod", "Kubernetes Pod", "Containers & Kubernetes", Container, ["container"]),
          s("azure-kubernetes-service", "Kubernetes Service", "Containers & Kubernetes", Network, ["container", "network"]),
          s("azure-kubernetes-ingress", "Kubernetes Ingress", "Containers & Kubernetes", Route, ["container", "reverse-proxy"]),
          s("azure-replicaset", "Kubernetes ReplicaSet", "Containers & Kubernetes", Boxes, ["container", "autoscaling"]),
          s("azure-cluster-autoscaler", "Cluster Autoscaler", "Containers & Kubernetes", Scale, ["container", "autoscaling"]),
          s("azure-kubernetes-node", "Kubernetes Node", "Containers & Kubernetes", Server, ["container", "compute"]),
        ],
      },
      {
        name: "Caching",
        services: [
          s("azure-redis", "Azure Cache for Redis", "Caching", Gauge, ["cache"]),
          s("azure-cache-api", "API Management Cache", "Caching", Gauge, ["cache", "api-gateway"]),
          s("azure-frontdoor-cache", "Azure Front Door Cache", "Caching", Globe, ["cache", "cdn"]),
        ],
      },
      {
        name: "Security",
        services: [
          s("entra", "Entra ID", "Security", ShieldCheck, ["auth"]),
          s("waf", "Azure WAF", "Security", Shield, ["waf"]),
          s("azure-firewall", "Azure Firewall", "Security", Shield, ["waf", "private-network"]),
          s("keyvault", "Key Vault", "Security", FileKey, ["secrets", "encryption"]),
          s("nsg", "Network Security Group", "Security", Lock, ["private-network"]),
          s("defender", "Defender for Cloud", "Security", Shield, ["monitoring"]),
          s("ddos", "DDoS Protection", "Security", Shield, ["waf"]),
          s("managed-identity", "Managed Identity", "Security", Users, ["auth"]),
          s("rbac-role", "Azure RBAC Role", "Security", ShieldCheck, ["auth"]),
          s("private-endpoint", "Private Endpoint", "Security", Network, ["private-network"]),
          s("azure-sentinel", "Microsoft Sentinel", "Security", Shield, ["monitoring"]),
          s("entra-external-id", "Microsoft Entra External ID", "Security", Users, ["auth"]),
          s("entra-id-protection", "Entra ID Protection", "Security", Shield, ["monitoring"]),
          s("azure-policy-security", "Azure Policy", "Security", ShieldCheck, ["monitoring"]),
          s("defender-identity", "Defender for Identity", "Security", Shield, ["monitoring"]),
          s("defender-endpoint", "Defender for Endpoint", "Security", Shield, ["monitoring"]),
        ],
      },
      {
        name: "Monitoring",
        services: [
          s("azure-monitor-metrics", "Monitor Metrics", "Monitoring", BarChart3, ["monitoring"]),
          s("azure-monitor-alerts", "Monitor Alerts", "Monitoring", Activity, ["monitoring"]),
        ],
      },
      {
        name: "CDN & Edge",
        services: [
          s("azurecdn", "Azure CDN", "CDN & Edge", Globe, ["cdn"]),
          s("azurefrontdoor", "Azure Front Door", "CDN & Edge", Globe, ["cdn", "load-balancer"]),
        ],
      },
      {
        name: "DevOps",
        services: [
          s("azuredevops", "Azure DevOps", "DevOps", Workflow, ["compute"]),
          s("azure-devops-pipelines", "Azure DevOps Pipelines", "DevOps", Workflow, ["compute"]),
          s("githubactions", "GitHub Actions", "DevOps", Zap, ["compute"]),
          s("acr", "Container Registry", "DevOps", Archive, ["object-storage"]),
          s("armbicep", "ARM / Bicep", "DevOps", Layers, ["compute"]),
        ],
      },
      {
        name: "Analytics",
        services: [
          s("synapse", "Synapse Analytics", "Analytics", Database, ["database", "warehouse"]),
          s("databricks", "Databricks", "Analytics", Layers, ["compute"]),
          s("datafactory", "Data Factory ETL", "Analytics", Workflow, ["compute", "etl"]),
          s("datalakegen2", "Data Lake Storage Gen2", "Analytics", Archive, ["object-storage", "data-lake"]),
          s("datacatalog", "Microsoft Purview", "Analytics", Layers, ["data-catalog"]),
          s("powerbi", "Power BI", "Analytics", BarChart3, ["bi"]),
          s("hdinsight", "HDInsight", "Analytics", Server, ["compute", "analytics"]),
          s("streamanalytics", "Stream Analytics", "Analytics", Waves, ["streaming"]),
          s("microsoft-fabric", "Microsoft Fabric", "Analytics", Layers, ["analytics", "warehouse"]),
          s("fabric-lakehouse", "Fabric Lakehouse", "Analytics", Database, ["data-lake", "warehouse"]),
          s("azure-data-explorer", "Azure Data Explorer", "Analytics", Database, ["analytics", "warehouse"]),
        ],
      },
      {
        name: "AI / ML",
        services: [
          s("openai", "Azure OpenAI", "AI / ML", Cpu, ["compute", "ai"]),
          s("machinelearning", "Machine Learning", "AI / ML", Server, ["compute", "ai"]),
          s("cognitiveservices", "Cognitive Services", "AI / ML", Zap, ["compute", "ai"]),
          s("botservice", "Bot Service", "AI / ML", MessageSquare, ["compute", "ai"]),
          s("azure-ai-search", "Azure AI Search", "AI / ML", Database, ["ai", "search"]),
          s("azure-document-intelligence", "Azure AI Document Intelligence", "AI / ML", Layers, ["ai", "ml"]),
          s("azure-ai-language", "Azure AI Language", "AI / ML", Cpu, ["ai", "ml"]),
          s("azure-ai-vision", "Azure AI Vision", "AI / ML", Cpu, ["ai", "ml"]),
          s("azure-ai-speech", "Azure AI Speech", "AI / ML", Radio, ["ai", "ml"]),
          s("azure-ai-content-safety", "Azure AI Content Safety", "AI / ML", ShieldCheck, ["ai", "ml"]),
          s("azure-ai-foundry", "Azure AI Foundry", "AI / ML", Cpu, ["ai", "ml"]),
        ],
      },
      {
        name: "Messaging",
        services: [
          s("messaging-servicebus-queue", "Service Bus Queue", "Messaging", MessageSquare, ["queue"]),
          s("messaging-servicebus-topic", "Service Bus Topic", "Messaging", Radio, ["pubsub"]),
          s("messaging-event-grid", "Event Grid Topic", "Messaging", Radio, ["pubsub"]),
          s("messaging-event-hubs", "Event Hubs Namespace", "Messaging", Waves, ["streaming"]),
          s("messaging-queue-storage", "Queue Storage Queue", "Messaging", MessageSquare, ["queue"]),
          s("messaging-azure-relay", "Azure Relay", "Messaging", Network, ["queue"]),
        ],
      },
      {
        name: "Management",
        services: [
          s("monitor", "Azure Monitor", "Management", BarChart3, ["monitoring"]),
          s("azure-resource-manager", "Azure Resource Manager", "Management", Layers, ["compute"]),
          s("azure-policy-management", "Azure Policy", "Management", ShieldCheck, ["monitoring"]),
          s("azure-cost-management", "Cost Management", "Management", BarChart3, ["monitoring"]),
          s("azure-service-health", "Service Health", "Management", Activity, ["health-check"]),
          s("azure-automation", "Azure Automation", "Management", Settings, ["compute"]),
          s("azure-update-manager", "Azure Update Manager", "Management", Settings, ["compute"]),
          s("azure-arc", "Azure Arc", "Management", Cloud, ["compute", "network"]),
          s("azure-advisor", "Azure Advisor", "Management", ShieldCheck, ["monitoring"]),
        ],
      },
      {
        name: "Observability",
        services: [
          s("appinsights", "Application Insights", "Observability", Activity, ["tracing"]),
          s("loganalytics", "Log Analytics", "Observability", Activity, ["monitoring"]),
          s("azure-managed-prometheus", "Azure Monitor Managed Prometheus", "Observability", Activity, ["monitoring"]),
          s("azure-managed-grafana", "Azure Managed Grafana", "Observability", BarChart3, ["monitoring"]),
          s("azure-workbooks", "Azure Monitor Workbooks", "Observability", BarChart3, ["monitoring"]),
          s("azure-monitor-diagnostic-settings", "Diagnostic Settings", "Observability", Settings, ["monitoring"]),
          s("azure-monitor-change-analysis", "Change Analysis", "Observability", Activity, ["monitoring"]),
          s("azure-application-map", "Application Insights Application Map", "Observability", Activity, ["tracing", "monitoring"]),
        ],
      },
      {
        name: "Migration",
        services: [
          s("azuremigrate", "Azure Migrate", "Migration", Globe, ["network"]),
          s("asr", "Site Recovery", "Migration", Database, ["network"]),
          s("databox", "Data Box", "Migration", HardDrive, ["network"]),
        ],
      },
      {
        name: "Clients",
        services: [
          s("users", "Users", "Clients", Users, ["client"]),
          s("mobile", "Mobile App", "Clients", Signal, ["client"]),
        ],
      },
    ],
  },
  gcp: {
    id: "gcp",
    name: "Google Cloud Platform",
    short: "GCP",
    colorVar: "var(--gcp)",
    categories: [
      {
        name: "Compute",
        services: [
          s("gce", "Compute Engine", "Compute", Server, ["compute"]),
          s("cloudfunctions", "Cloud Functions", "Compute", Zap, ["serverless", "compute"]),
          s("cloudrun", "Cloud Run", "Compute", Container, ["container", "compute"]),
          s("gke", "GKE", "Compute", Boxes, ["container", "compute"]),
          s("appengine", "App Engine", "Compute", Cloud, ["compute"]),
          s("mig", "Managed Instance Group", "Compute", Scale, ["autoscaling"]),
          s("gcp-batch", "Google Cloud Batch", "Compute", Server, ["compute", "autoscaling"]),
          s("bare-metal-solution", "Bare Metal Solution", "Compute", Server, ["compute"]),
          s("sole-tenant-node", "Sole-Tenant Node", "Compute", Server, ["compute", "private-network"]),
          s("cloud-run-jobs", "Cloud Run Jobs", "Compute", Container, ["container", "compute"]),
          s("cloud-run-functions", "Cloud Run Functions", "Compute", Zap, ["serverless", "compute"]),
        ],
      },
      {
        name: "Networking",
        services: [
          s("vpc", "VPC", "Networking", Network, ["network", "private-network"]),
          s("subnet", "Subnet", "Networking", Split, ["network"]),
          s("clouddns", "Cloud DNS", "Networking", Route, ["dns"]),
          s("cdn", "Cloud CDN", "Networking", Globe, ["cdn"]),
          s("apigee", "Apigee API Gateway", "Networking", Workflow, ["api-gateway"]),
          s("clb", "Cloud Load Balancing", "Networking", Scale, ["load-balancer"]),
          s("reverse-proxy", "Reverse Proxy", "Networking", Route, ["reverse-proxy", "load-balancer"]),
          s("natgw", "Cloud NAT", "Networking", Network, ["network"]),
          s("cloudrouter", "Cloud Router", "Networking", Route, ["network"]),
          s("cloudinterconnect", "Cloud Interconnect", "Networking", Network, ["network"]),
          s("armor-network", "Cloud Armor", "Networking", Shield, ["waf"]),
          s("gcp-availability-zone", "Availability Zone", "Networking", Globe, ["network", "failover"]),
          s("gcp-load-balancer", "Application Load Balancer", "Networking", Scale, ["load-balancer"]),
          s("network-connectivity-center", "Network Connectivity Center", "Networking", Network, ["network"]),
          s("cloud-vpn", "Cloud VPN", "Networking", Network, ["network", "private-network"]),
          s("service-directory", "Service Directory", "Networking", Route, ["network"]),
          s("network-intelligence-center", "Network Intelligence Center", "Networking", Activity, ["network", "monitoring"]),
          s("packet-mirroring", "Packet Mirroring", "Networking", Network, ["network", "monitoring"]),
          s("external-application-load-balancer", "External Application Load Balancer", "Networking", Scale, ["load-balancer"]),
        ],
      },
      {
        name: "Storage",
        services: [
          s("gcs", "Cloud Storage", "Storage", Archive, ["object-storage"]),
          s("pd", "Persistent Disk", "Storage", HardDrive, ["block-storage"]),
          s("filestore", "Filestore", "Storage", HardDrive, ["block-storage"]),
          s("coldline", "Coldline Archive", "Storage", Archive, ["archive"]),
          s("gcs-bucket", "Cloud Storage Bucket", "Storage", Archive, ["object-storage"]),
          s("gcs-object", "Cloud Storage Object", "Storage", Archive, ["object-storage"]),
          s("hyperdisk", "Hyperdisk", "Storage", HardDrive, ["block-storage"]),
          s("backup-dr", "Backup and DR Service", "Storage", Archive, ["storage", "archive"]),
          s("gcs-autoclass", "Cloud Storage Autoclass", "Storage", Archive, ["object-storage", "archive"]),
          s("cloud-storage-fuse", "Cloud Storage FUSE", "Storage", HardDrive, ["storage", "object-storage"]),
          s("persistent-disk-snapshot", "Persistent Disk Snapshot", "Storage", Archive, ["block-storage", "archive"]),
          s("storagetransfer", "Storage Transfer Service", "Storage", HardDrive, ["network", "storage"]),
        ],
      },
      {
        name: "Database",
        services: [
          s("cloudsql", "Cloud SQL", "Database", Database, ["database", "managed-database", "sql", "read-replica", "replication"]),
          s("spanner", "Spanner", "Database", Database, ["database", "managed-database", "sql", "replication"]),
          s("firestore", "Firestore", "Database", Layers, ["database", "nosql"]),
          s("bigtable", "Bigtable", "Database", Layers, ["database", "nosql", "replication"]),
          s("memorystore", "Memorystore", "Database", Gauge, ["cache"]),
          s("alloydb", "AlloyDB", "Database", Database, ["database", "managed-database"]),
          s("datastore", "Datastore", "Database", Layers, ["database", "nosql"]),
          s("bigtable-instance", "Bigtable Instance", "Database", Database, ["database", "nosql"]),
          s("spanner-instance", "Spanner Instance", "Database", Database, ["database", "managed-database", "sql"]),
          s("cloudsql-postgresql", "Cloud SQL for PostgreSQL", "Database", Database, ["database", "managed-database", "sql"]),
          s("cloudsql-sqlserver", "Cloud SQL for SQL Server", "Database", Database, ["database", "managed-database", "sql"]),
        ],
      },
      {
        name: "Integration",
        services: [
          s("pubsub", "Pub/Sub", "Integration", Radio, ["pubsub", "queue"]),
          s("tasks", "Cloud Tasks", "Integration", Timer, ["queue"]),
          s("eventarc", "Eventarc", "Integration", Workflow, ["pubsub"]),
          s("eventbus", "Event Bus", "Integration", Workflow, ["event-bus", "pubsub"]),
          s("cloudendpoints", "Cloud Endpoints", "Integration", Workflow, ["api-gateway"]),
          s("workflows", "Workflows", "Integration", Workflow, ["serverless"]),
          s("cloud-scheduler", "Cloud Scheduler", "Integration", Timer, ["queue"]),
          s("application-integration", "Application Integration", "Integration", Workflow, ["serverless"]),
          s("cloud-composer", "Cloud Composer", "Integration", Workflow, ["compute", "etl"]),
          s("managed-apache-kafka", "Managed Service for Apache Kafka", "Integration", Waves, ["streaming"]),
          s("integration-connectors", "Integration Connectors", "Integration", Workflow, ["etl", "event-bus"]),
          s("gcp-api-lifecycle", "API hub", "Integration", Workflow, ["api-gateway"]),
        ],
      },
      {
        name: "API & Application Integration",
        services: [
          s("gcp-rest-api", "API Gateway REST API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("gcp-http-api", "API Gateway HTTP API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("gcp-websocket-api", "API Gateway WebSocket API", "API & Application Integration", Workflow, ["api-gateway"]),
          s("gcp-api-endpoint", "API Gateway Endpoint", "API & Application Integration", Route, ["api-gateway"]),
          s("gcp-api-authentication", "API Gateway Authentication", "API & Application Integration", ShieldCheck, ["api-gateway", "auth"]),
          s("gcp-api-authorizer", "API Gateway Authorizer", "API & Application Integration", ShieldCheck, ["api-gateway", "auth"]),
          s("gcp-api-cache", "API Gateway Cache", "API & Application Integration", Gauge, ["api-gateway", "cache"]),
        ],
      },
      {
        name: "Containers & Kubernetes",
        services: [
          s("gcp-kubernetes-cluster", "Kubernetes Cluster", "Containers & Kubernetes", Boxes, ["container"]),
          s("gcp-kubernetes-pod", "Kubernetes Pod", "Containers & Kubernetes", Container, ["container"]),
          s("gcp-kubernetes-service", "Kubernetes Service", "Containers & Kubernetes", Network, ["container", "network"]),
          s("gcp-kubernetes-ingress", "Kubernetes Ingress", "Containers & Kubernetes", Route, ["container", "reverse-proxy"]),
          s("gcp-replicaset", "Kubernetes ReplicaSet", "Containers & Kubernetes", Boxes, ["container", "autoscaling"]),
          s("gcp-cluster-autoscaler", "Cluster Autoscaler", "Containers & Kubernetes", Scale, ["container", "autoscaling"]),
          s("gcp-kubernetes-node", "Kubernetes Node", "Containers & Kubernetes", Server, ["container", "compute"]),
        ],
      },
      {
        name: "Caching",
        services: [
          s("gcp-redis", "Memorystore for Redis", "Caching", Gauge, ["cache"]),
          s("gcp-memcached", "Memorystore for Memcached", "Caching", Gauge, ["cache"]),
          s("gcp-cdn-cache", "Cloud CDN Cache", "Caching", Globe, ["cache", "cdn"]),
        ],
      },
      {
        name: "Security",
        services: [
          s("iam", "Cloud IAM", "Security", ShieldCheck, ["auth"]),
          s("identityplatform", "Identity Platform", "Security", Users, ["auth"]),
          s("armor", "Cloud Armor", "Security", Shield, ["waf"]),
          s("kms", "Cloud KMS", "Security", Key, ["encryption"]),
          s("secretmanager", "Secret Manager", "Security", FileKey, ["secrets"]),
          s("firewall", "VPC Firewall", "Security", Lock, ["private-network"]),
          s("iap", "Identity-Aware Proxy", "Security", ShieldCheck, ["auth"]),
          s("scc", "Security Command Center", "Security", Shield, ["monitoring"]),
          s("service-account", "Service Account", "Security", Users, ["auth"]),
          s("iam-role", "IAM Role", "Security", ShieldCheck, ["auth"]),
          s("iam-policy", "IAM Policy", "Security", FileKey, ["auth"]),
          s("private-service-connect", "Private Service Connect", "Security", Network, ["private-network"]),
          s("certificate-manager", "Certificate Manager", "Security", FileKey, ["encryption"]),
          s("certificate-authority-service", "Certificate Authority Service", "Security", FileKey, ["encryption"]),
          s("binary-authorization", "Binary Authorization", "Security", ShieldCheck, ["auth"]),
          s("recaptcha-enterprise", "reCAPTCHA Enterprise", "Security", Shield, ["waf"]),
          s("access-context-manager", "Access Context Manager", "Security", ShieldCheck, ["auth"]),
          s("cloud-ids", "Cloud IDS", "Security", Shield, ["monitoring"]),
          s("vpc-service-controls", "VPC Service Controls", "Security", Lock, ["private-network"]),
        ],
      },
      {
        name: "Monitoring",
        services: [
          s("errorreporting", "Error Reporting", "Monitoring", Activity, ["monitoring"]),
          s("alerting", "Cloud Monitoring Alerting", "Monitoring", Activity, ["monitoring"]),
          s("metrics", "Cloud Monitoring Metrics", "Monitoring", BarChart3, ["monitoring"]),
        ],
      },
      {
        name: "CDN & Edge",
        services: [
          s("gcpcdn", "Cloud CDN", "CDN & Edge", Globe, ["cdn"]),
          s("mediacdn", "Media CDN", "CDN & Edge", Globe, ["cdn"]),
        ],
      },
      {
        name: "DevOps",
        services: [
          s("cloudbuild", "Cloud Build", "DevOps", Cpu, ["compute"]),
          s("clouddeploy", "Cloud Deploy", "DevOps", Cloud, ["compute"]),
          s("artifactregistry", "Artifact Registry", "DevOps", Archive, ["object-storage"]),
          s("sourcerepositories", "Source Repositories", "DevOps", Archive, ["compute"]),
          s("deploymentmanager", "Deployment Manager", "DevOps", Layers, ["compute"]),
        ],
      },
      {
        name: "Analytics",
        services: [
          s("pubsub-lite", "Pub/Sub Lite", "Analytics", Waves, ["streaming", "analytics"]),
          s("bigquery", "BigQuery", "Analytics", Database, ["database", "warehouse"]),
          s("dataflow", "Dataflow", "Analytics", Waves, ["streaming"]),
          s("datalake", "Cloud Storage Data Lake", "Analytics", Archive, ["object-storage", "data-lake"]),
          s("datacatalog", "Dataplex Data Catalog", "Analytics", Layers, ["data-catalog"]),
          s("datafusion", "Cloud Data Fusion ETL", "Analytics", Workflow, ["etl"]),
          s("lookerstudio", "Looker Studio", "Analytics", BarChart3, ["bi"]),
          s("dataproc", "Dataproc", "Analytics", Server, ["compute"]),
          s("looker", "Looker", "Analytics", BarChart3, ["compute"]),
          s("biglake", "BigLake", "Analytics", Database, ["data-lake", "warehouse"]),
          s("dataform", "Dataform", "Analytics", Workflow, ["etl"]),
          s("datastream", "Datastream", "Analytics", Waves, ["streaming", "etl"]),
          s("bigquery-ml", "BigQuery ML", "Analytics", Cpu, ["warehouse", "ml"]),
          s("bigquery-omni", "BigQuery Omni", "Analytics", Database, ["warehouse", "analytics"]),
          s("dataplex", "Dataplex", "Analytics", Layers, ["data-catalog", "data-lake"]),
        ],
      },
      {
        name: "AI / ML",
        services: [
          s("automl", "Vertex AI AutoML", "AI / ML", Cpu, ["ai", "ml"]),
          s("vertexai", "Vertex AI", "AI / ML", Cpu, ["compute", "ai"]),
          s("cloudvision", "Cloud Vision", "AI / ML", Zap, ["compute", "ai"]),
          s("dialogflow", "Dialogflow", "AI / ML", MessageSquare, ["compute", "ai"]),
          s("speechtotext", "Speech-to-Text", "AI / ML", Radio, ["compute", "ai"]),
          s("naturallanguage", "Natural Language API", "AI / ML", Layers, ["compute", "ai"]),
          s("document-ai", "Document AI", "AI / ML", Layers, ["ai", "ml"]),
          s("cloud-translation", "Cloud Translation", "AI / ML", Cpu, ["ai", "ml"]),
          s("vertex-ai-search", "Vertex AI Search", "AI / ML", Database, ["ai", "search"]),
          s("vertex-ai-agent-builder", "Vertex AI Agent Builder", "AI / ML", Users, ["ai", "ml"]),
          s("vertex-ai-model-garden", "Vertex AI Model Garden", "AI / ML", Cpu, ["ai", "ml"]),
          s("text-to-speech", "Text-to-Speech", "AI / ML", Radio, ["ai", "ml"]),
          s("vertex-ai-workbench", "Vertex AI Workbench", "AI / ML", Server, ["ai", "compute"]),
        ],
      },
      {
        name: "Messaging",
        services: [
          s("messaging-pubsub-topic", "Pub/Sub Topic", "Messaging", Radio, ["pubsub"]),
          s("messaging-pubsub-subscription", "Pub/Sub Subscription", "Messaging", MessageSquare, ["queue"]),
          s("messaging-cloud-tasks", "Cloud Tasks Queue", "Messaging", Timer, ["queue"]),
          s("messaging-cloud-scheduler", "Cloud Scheduler Job", "Messaging", Timer, ["queue"]),
          s("messaging-eventarc-trigger", "Eventarc Trigger", "Messaging", Workflow, ["event-bus", "pubsub"]),
          s("messaging-managed-kafka", "Managed Apache Kafka Cluster", "Messaging", Waves, ["streaming"]),
        ],
      },
      {
        name: "Management",
        services: [
          s("monitoring", "Cloud Monitoring", "Management", BarChart3, ["monitoring"]),
          s("logging", "Cloud Logging", "Management", Activity, ["monitoring"]),
          s("cloud-resource-manager", "Cloud Resource Manager", "Management", Layers, ["compute"]),
          s("organization-policy", "Organization Policy", "Management", ShieldCheck, ["monitoring"]),
          s("cloud-billing", "Cloud Billing", "Management", BarChart3, ["monitoring"]),
          s("cloud-asset-inventory", "Cloud Asset Inventory", "Management", Database, ["monitoring"]),
          s("service-usage", "Service Usage", "Management", Settings, ["compute"]),
          s("cloud-deployment-manager", "Infrastructure Manager", "Management", Layers, ["compute"]),
          s("cloud-recommender", "Recommender", "Management", Activity, ["monitoring"]),
        ],
      },
      {
        name: "Observability",
        services: [
          s("monitoring-observability", "Cloud Monitoring", "Observability", BarChart3, ["monitoring"]),
          s("trace", "Cloud Trace", "Observability", Activity, ["tracing"]),
          s("cloud-profiler", "Cloud Profiler", "Observability", Activity, ["monitoring"]),
          s("managed-prometheus", "Google Cloud Managed Service for Prometheus", "Observability", Activity, ["monitoring"]),
          s("managed-grafana", "Google Cloud Managed Service for Grafana", "Observability", BarChart3, ["monitoring"]),
          s("uptime-checks", "Uptime Checks", "Observability", Activity, ["health-check", "monitoring"]),
          s("log-router", "Log Router", "Observability", Route, ["monitoring"]),
          s("ops-agent", "Google Cloud Ops Agent", "Observability", Activity, ["monitoring"]),
          s("cloud-audit-logs", "Cloud Audit Logs", "Observability", Activity, ["monitoring"]),
        ],
      },
      {
        name: "Migration",
        services: [
          s("migratevms", "Migrate to VMs", "Migration", Server, ["network"]),
          s("dmsgcp", "Database Migration", "Migration", Database, ["network"]),
        ],
      },
      {
        name: "Clients",
        services: [
          s("users", "Users", "Clients", Users, ["client"]),
          s("mobile", "Mobile App", "Clients", Signal, ["client"]),
        ],
      },
    ],
  },
};

export function findService(cloud: CloudId, serviceId: string): ServiceDef | undefined {
  for (const cat of CLOUDS[cloud].categories) {
    const hit = cat.services.find((svc) => svc.id === serviceId);
    if (hit) return hit;
  }
  return undefined;
}

export const BOUNDARY_KINDS = [
  { id: "region", label: "Region", color: "var(--info)", icon: Globe },
  { id: "vpc", label: "Virtual Network", color: "var(--primary)", icon: Network },
  { id: "az", label: "Availability Zone", color: "var(--muted-foreground)", icon: Cloud },
  { id: "public-subnet", label: "Public Subnet", color: "var(--warning)", icon: Split },
  { id: "private-subnet", label: "Private Subnet", color: "var(--success)", icon: Split },
  { id: "security-zone", label: "Security Zone", color: "var(--destructive)", icon: Shield },
  { id: "service-boundary", label: "Service Boundary", color: "var(--primary)", icon: Layers },
] as const;

/** Legacy kinds remain supported when loading older diagrams but are hidden from the library. */
export type BoundaryKind =
  | (typeof BOUNDARY_KINDS)[number]["id"]
  | "k8s"
  | "service-group"
  | "database-layer"
  | "security-boundary";

export const ARCHITECTURE_PATTERNS = [
  "Monolithic",
  "Layered (N-Tier)",
  "Microservices",
  "Event-Driven",
  "Serverless",
  "CQRS",
  "Distributed System",
];

export const SCALES = ["1K Users", "10K Users", "100K Users", "1M+ Users", "10M+ Users"];

export const INDUSTRIES = [
  "E-Commerce",
  "Banking",
  "Healthcare",
  "Education",
  "Gaming",
  "Social Media",
  "Enterprise SaaS",
  "Government",
];

export const PRIORITIES = [
  "Security",
  "Scalability",
  "Availability",
  "Performance",
  "Cost Optimization",
  "Simplicity",
];
