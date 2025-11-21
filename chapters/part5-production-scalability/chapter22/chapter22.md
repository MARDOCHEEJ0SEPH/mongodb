# Chapter 22: Production Deployment Patterns

## Overview

Deploying MongoDB in production requires careful planning of infrastructure, automation, and deployment strategies. This chapter covers modern deployment architectures, Infrastructure as Code practices, container orchestration, and zero-downtime upgrade patterns that ensure reliable and scalable MongoDB deployments.

## Learning Objectives

By the end of this chapter, you will be able to:

- Design single-region and multi-region deployment architectures
- Implement Infrastructure as Code for MongoDB using Terraform, Ansible, and Kubernetes
- Deploy MongoDB in containerized environments with proper StatefulSet configurations
- Execute blue-green deployments for zero-downtime upgrades
- Create comprehensive production readiness checklists
- Automate deployment workflows with CI/CD integration

## 22.1 Deployment Architectures

### 22.1.1 Single-Region Deployment

A single-region deployment provides high availability within one geographic region.

**Three-Node Replica Set Architecture:**

```yaml
# Single-region architecture diagram (conceptual)
architecture:
  region: us-east-1
  availability_zones:
    - us-east-1a:
        - mongodb-primary (high priority)
        - application-servers
    - us-east-1b:
        - mongodb-secondary-1
        - application-servers
    - us-east-1c:
        - mongodb-secondary-2
        - application-servers
  load_balancer:
    type: application
    health_checks: true
    ssl_termination: true
```

**Replica Set Configuration:**

```javascript
// Single-region replica set configuration
const singleRegionConfig = {
  _id: "prod-rs",
  members: [
    {
      _id: 0,
      host: "mongodb-az1.internal:27017",
      priority: 2,
      tags: { az: "us-east-1a", nodeType: "primary" }
    },
    {
      _id: 1,
      host: "mongodb-az2.internal:27017",
      priority: 1,
      tags: { az: "us-east-1b", nodeType: "secondary" }
    },
    {
      _id: 2,
      host: "mongodb-az3.internal:27017",
      priority: 1,
      tags: { az: "us-east-1c", nodeType: "secondary" }
    }
  ],
  settings: {
    electionTimeoutMillis: 10000,
    heartbeatIntervalMillis: 2000,
    heartbeatTimeoutSecs: 10,
    getLastErrorDefaults: {
      w: "majority",
      wtimeout: 5000
    },
    catchUpTimeoutMillis: -1
  }
};

// Initialize the replica set
// rs.initiate(singleRegionConfig);

// Set read preference for application
const readPreference = {
  mode: 'primaryPreferred',
  tagSets: [{ az: 'us-east-1a' }],
  maxStalenessSeconds: 90
};
```

### 22.1.2 Multi-Region Deployment

Multi-region deployments provide disaster recovery and global data distribution.

**Global Deployment Architecture:**

```javascript
// Multi-region replica set with regional priorities
const multiRegionConfig = {
  _id: "global-rs",
  members: [
    // US East (Primary Region)
    {
      _id: 0,
      host: "mongodb-us-east-1a.global:27017",
      priority: 3,
      tags: {
        region: "us-east",
        dc: "us-east-1a",
        priority: "high"
      }
    },
    {
      _id: 1,
      host: "mongodb-us-east-1b.global:27017",
      priority: 2,
      tags: {
        region: "us-east",
        dc: "us-east-1b",
        priority: "high"
      }
    },
    // EU West (Secondary Region)
    {
      _id: 2,
      host: "mongodb-eu-west-1a.global:27017",
      priority: 1,
      tags: {
        region: "eu-west",
        dc: "eu-west-1a",
        priority: "medium"
      }
    },
    {
      _id: 3,
      host: "mongodb-eu-west-1b.global:27017",
      priority: 1,
      tags: {
        region: "eu-west",
        dc: "eu-west-1b",
        priority: "medium"
      }
    },
    // AP Southeast (DR Region)
    {
      _id: 4,
      host: "mongodb-ap-southeast-1a.global:27017",
      priority: 0,
      tags: {
        region: "ap-southeast",
        dc: "ap-southeast-1a",
        priority: "low"
      },
      hidden: false,
      votes: 1
    }
  ],
  settings: {
    electionTimeoutMillis: 10000,
    heartbeatTimeoutSecs: 10,
    getLastErrorDefaults: {
      w: "majority",
      wtimeout: 10000
    }
  },
  writeConcernMajorityJournalDefault: true
};

// Client configuration for multi-region
const { MongoClient } = require('mongodb');

async function createMultiRegionClient(userRegion) {
  const client = await MongoClient.connect(
    'mongodb://global-rs:27017/?replicaSet=global-rs',
    {
      readPreference: {
        mode: 'nearest',
        tagSets: [
          { region: userRegion },          // Prefer user's region
          { priority: 'high' },            // Fall back to high priority
          {}                               // Any member as last resort
        ],
        maxStalenessSeconds: 120
      },
      readConcern: { level: 'majority' },
      writeConcern: {
        w: 'majority',
        wtimeout: 10000,
        j: true
      },
      retryWrites: true,
      retryReads: true,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    }
  );

  return client;
}
```

### 22.1.3 Hybrid Cloud Deployment

Combining on-premises and cloud infrastructure:

```javascript
// Hybrid deployment configuration
const hybridConfig = {
  _id: "hybrid-rs",
  members: [
    // On-premises data center
    {
      _id: 0,
      host: "mongodb-onprem-1.corp:27017",
      priority: 2,
      tags: {
        location: "on-premises",
        dc: "corporate-dc-1",
        compliance: "pci-dss"
      }
    },
    {
      _id: 1,
      host: "mongodb-onprem-2.corp:27017",
      priority: 2,
      tags: {
        location: "on-premises",
        dc: "corporate-dc-2",
        compliance: "pci-dss"
      }
    },
    // Cloud (AWS)
    {
      _id: 2,
      host: "mongodb-aws-1.cloud:27017",
      priority: 1,
      tags: {
        location: "cloud",
        provider: "aws",
        region: "us-east-1"
      }
    },
    // Cloud (Azure) - DR
    {
      _id: 3,
      host: "mongodb-azure-1.cloud:27017",
      priority: 0,
      tags: {
        location: "cloud",
        provider: "azure",
        region: "eastus"
      },
      hidden: true
    }
  ],
  settings: {
    electionTimeoutMillis: 15000, // Higher timeout for cloud connectivity
    heartbeatTimeoutSecs: 15,
    getLastErrorDefaults: {
      w: 2, // At least 2 on-premises nodes
      wtimeout: 5000
    }
  }
};
```

### 22.1.4 Edge Deployment Patterns

Deploying MongoDB at edge locations for low-latency access:

```javascript
// Edge deployment with local replicas
const edgeConfig = {
  _id: "edge-rs",
  members: [
    // Central cloud cluster
    {
      _id: 0,
      host: "mongodb-central.cloud:27017",
      priority: 3,
      tags: {
        location: "central",
        tier: "cloud"
      }
    },
    // Edge locations
    {
      _id: 1,
      host: "mongodb-edge-sf.local:27017",
      priority: 1,
      tags: {
        location: "edge",
        city: "san-francisco",
        tier: "edge"
      }
    },
    {
      _id: 2,
      host: "mongodb-edge-ny.local:27017",
      priority: 1,
      tags: {
        location: "edge",
        city: "new-york",
        tier: "edge"
      }
    },
    {
      _id: 3,
      host: "mongodb-edge-london.local:27017",
      priority: 1,
      tags: {
        location: "edge",
        city: "london",
        tier: "edge"
      }
    }
  ]
};

// Edge-aware client routing
class EdgeAwareClient {
  constructor(edgeLocation) {
    this.edgeLocation = edgeLocation;
  }

  async connect() {
    return await MongoClient.connect(
      'mongodb://edge-rs:27017',
      {
        readPreference: {
          mode: 'nearest',
          tagSets: [
            { city: this.edgeLocation }, // Local edge first
            { tier: 'edge' },             // Any edge
            { location: 'central' }       // Fall back to central
          ],
          maxStalenessSeconds: 30
        }
      }
    );
  }
}
```

## 22.2 Infrastructure as Code

### 22.2.1 Terraform for MongoDB

**Complete Terraform Configuration:**

```hcl
# terraform/mongodb-cluster/main.tf

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

# Variables
variable "aws_region" {
  default = "us-east-1"
}

variable "environment" {
  default = "production"
}

variable "mongodb_version" {
  default = "7.0"
}

variable "instance_type" {
  default = "r6g.xlarge"
}

# VPC Configuration
resource "aws_vpc" "mongodb_vpc" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = {
    Name        = "mongodb-${var.environment}-vpc"
    Environment = var.environment
  }
}

# Subnets across availability zones
resource "aws_subnet" "mongodb_subnet" {
  count             = 3
  vpc_id            = aws_vpc.mongodb_vpc.id
  cidr_block        = "10.0.${count.index + 1}.0/24"
  availability_zone = data.aws_availability_zones.available.names[count.index]

  tags = {
    Name        = "mongodb-${var.environment}-subnet-${count.index + 1}"
    Environment = var.environment
  }
}

data "aws_availability_zones" "available" {
  state = "available"
}

# Security Group
resource "aws_security_group" "mongodb_sg" {
  name        = "mongodb-${var.environment}-sg"
  description = "Security group for MongoDB cluster"
  vpc_id      = aws_vpc.mongodb_vpc.id

  # MongoDB port
  ingress {
    from_port   = 27017
    to_port     = 27017
    protocol    = "tcp"
    cidr_blocks = [aws_vpc.mongodb_vpc.cidr_block]
  }

  # SSH access
  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["10.0.0.0/8"] # Internal only
  }

  # Allow all outbound
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "mongodb-${var.environment}-sg"
    Environment = var.environment
  }
}

# EBS volumes for MongoDB data
resource "aws_ebs_volume" "mongodb_data" {
  count             = 3
  availability_zone = data.aws_availability_zones.available.names[count.index]
  size              = 500
  type              = "gp3"
  iops              = 10000
  throughput        = 500
  encrypted         = true

  tags = {
    Name        = "mongodb-${var.environment}-data-${count.index + 1}"
    Environment = var.environment
  }
}

# EC2 instances for MongoDB
resource "aws_instance" "mongodb_instance" {
  count                  = 3
  ami                    = data.aws_ami.ubuntu.id
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.mongodb_subnet[count.index].id
  vpc_security_group_ids = [aws_security_group.mongodb_sg.id]
  key_name               = aws_key_pair.mongodb_key.key_name

  user_data = templatefile("${path.module}/user-data.sh", {
    mongodb_version = var.mongodb_version
    replica_set     = "prod-rs"
    node_id         = count.index
  })

  tags = {
    Name        = "mongodb-${var.environment}-${count.index + 1}"
    Environment = var.environment
    Role        = "mongodb"
  }

  lifecycle {
    ignore_changes = [ami, user_data]
  }
}

# Attach EBS volumes
resource "aws_volume_attachment" "mongodb_data_attachment" {
  count       = 3
  device_name = "/dev/xvdf"
  volume_id   = aws_ebs_volume.mongodb_data[count.index].id
  instance_id = aws_instance.mongodb_instance[count.index].id
}

# AMI for Ubuntu
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-arm64-server-*"]
  }
}

# SSH Key Pair
resource "aws_key_pair" "mongodb_key" {
  key_name   = "mongodb-${var.environment}-key"
  public_key = file("~/.ssh/mongodb_rsa.pub")
}

# Outputs
output "mongodb_private_ips" {
  value = aws_instance.mongodb_instance[*].private_ip
}

output "mongodb_instance_ids" {
  value = aws_instance.mongodb_instance[*].id
}
```

**User Data Script:**

```bash
#!/bin/bash
# terraform/mongodb-cluster/user-data.sh

set -e

MONGODB_VERSION="${mongodb_version}"
REPLICA_SET="${replica_set}"
NODE_ID="${node_id}"

# Update system
apt-get update
apt-get upgrade -y

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-$MONGODB_VERSION.asc | apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/$MONGODB_VERSION multiverse" | tee /etc/apt/sources.list.d/mongodb-org-$MONGODB_VERSION.list

apt-get update
apt-get install -y mongodb-org

# Format and mount data volume
mkfs -t ext4 /dev/xvdf
mkdir -p /data/mongodb
mount /dev/xvdf /data/mongodb
echo '/dev/xvdf /data/mongodb ext4 defaults,nofail 0 2' >> /etc/fstab

# Create MongoDB directories
mkdir -p /data/mongodb/data
mkdir -p /var/log/mongodb
chown -R mongodb:mongodb /data/mongodb
chown -R mongodb:mongodb /var/log/mongodb

# Configure MongoDB
cat > /etc/mongod.conf <<EOF
storage:
  dbPath: /data/mongodb/data
  journal:
    enabled: true
  wiredTiger:
    engineConfig:
      cacheSizeGB: 8

systemLog:
  destination: file
  logAppend: true
  path: /var/log/mongodb/mongod.log

net:
  port: 27017
  bindIp: 0.0.0.0

replication:
  replSetName: $REPLICA_SET

security:
  authorization: enabled

processManagement:
  fork: true
  timeZoneInfo: /usr/share/zoneinfo
EOF

# Start MongoDB
systemctl enable mongod
systemctl start mongod

# Wait for MongoDB to start
sleep 10

# Initialize replica set on first node
if [ "$NODE_ID" -eq "0" ]; then
  mongosh --eval "rs.initiate({
    _id: '$REPLICA_SET',
    members: [
      { _id: 0, host: '$(hostname -I | awk '{print $1}'):27017' }
    ]
  })"

  # Create admin user
  mongosh --eval "
    db.getSiblingDB('admin').createUser({
      user: 'admin',
      pwd: '$(openssl rand -base64 32)',
      roles: ['root']
    })
  "
fi
```

### 22.2.2 Ansible Playbooks

**Complete Ansible Playbook:**

```yaml
# ansible/mongodb-cluster.yml

---
- name: Deploy MongoDB Replica Set
  hosts: mongodb_servers
  become: yes
  vars:
    mongodb_version: "7.0"
    replica_set_name: "prod-rs"
    mongodb_port: 27017
    mongodb_data_dir: "/data/mongodb"
    admin_password: "{{ vault_mongodb_admin_password }}"

  tasks:
    - name: Update apt cache
      apt:
        update_cache: yes
        cache_valid_time: 3600

    - name: Install dependencies
      apt:
        name:
          - gnupg
          - curl
          - software-properties-common
        state: present

    - name: Add MongoDB GPG key
      apt_key:
        url: "https://www.mongodb.org/static/pgp/server-{{ mongodb_version }}.asc"
        state: present

    - name: Add MongoDB repository
      apt_repository:
        repo: "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/{{ mongodb_version }} multiverse"
        state: present

    - name: Install MongoDB
      apt:
        name: mongodb-org
        state: present
        update_cache: yes

    - name: Create MongoDB directories
      file:
        path: "{{ item }}"
        state: directory
        owner: mongodb
        group: mongodb
        mode: '0755'
      loop:
        - "{{ mongodb_data_dir }}"
        - "{{ mongodb_data_dir }}/data"
        - "/var/log/mongodb"

    - name: Configure MongoDB
      template:
        src: mongod.conf.j2
        dest: /etc/mongod.conf
        owner: mongodb
        group: mongodb
        mode: '0644'
      notify: restart mongodb

    - name: Enable and start MongoDB
      systemd:
        name: mongod
        enabled: yes
        state: started

    - name: Wait for MongoDB to start
      wait_for:
        port: "{{ mongodb_port }}"
        delay: 5
        timeout: 60

    - name: Initialize replica set (primary only)
      mongodb_replicaset:
        login_host: localhost
        replica_set: "{{ replica_set_name }}"
        members:
          - host: "{{ hostvars[groups['mongodb_servers'][0]]['ansible_default_ipv4']['address'] }}:{{ mongodb_port }}"
            priority: 2
          - host: "{{ hostvars[groups['mongodb_servers'][1]]['ansible_default_ipv4']['address'] }}:{{ mongodb_port }}"
            priority: 1
          - host: "{{ hostvars[groups['mongodb_servers'][2]]['ansible_default_ipv4']['address'] }}:{{ mongodb_port }}"
            priority: 1
      when: inventory_hostname == groups['mongodb_servers'][0]
      run_once: yes

    - name: Create admin user
      mongodb_user:
        login_host: localhost
        database: admin
        name: admin
        password: "{{ admin_password }}"
        roles: root
        state: present
      when: inventory_hostname == groups['mongodb_servers'][0]
      run_once: yes

    - name: Configure firewall
      ufw:
        rule: allow
        port: "{{ mongodb_port }}"
        proto: tcp
        from_ip: "{{ item }}"
      loop: "{{ groups['mongodb_servers'] | map('extract', hostvars, 'ansible_default_ipv4') | map(attribute='address') | list }}"

  handlers:
    - name: restart mongodb
      systemd:
        name: mongod
        state: restarted
```

**MongoDB Configuration Template:**

```jinja2
# ansible/templates/mongod.conf.j2

storage:
  dbPath: {{ mongodb_data_dir }}/data
  journal:
    enabled: true
  wiredTiger:
    engineConfig:
      cacheSizeGB: {{ (ansible_memtotal_mb * 0.5) | int // 1024 }}
      journalCompressor: snappy
    collectionConfig:
      blockCompressor: snappy
    indexConfig:
      prefixCompression: true

systemLog:
  destination: file
  logAppend: true
  path: /var/log/mongodb/mongod.log
  logRotate: reopen

net:
  port: {{ mongodb_port }}
  bindIp: 0.0.0.0
  maxIncomingConnections: 1000

replication:
  replSetName: {{ replica_set_name }}
  oplogSizeMB: 10240

security:
  authorization: enabled
  javascriptEnabled: false

processManagement:
  fork: true
  timeZoneInfo: /usr/share/zoneinfo
  pidFilePath: /var/run/mongodb/mongod.pid

operationProfiling:
  mode: slowOp
  slowOpThresholdMs: 100
```

**Inventory File:**

```ini
# ansible/inventory/production.ini

[mongodb_servers]
mongodb-1 ansible_host=10.0.1.10
mongodb-2 ansible_host=10.0.2.10
mongodb-3 ansible_host=10.0.3.10

[mongodb_servers:vars]
ansible_user=ubuntu
ansible_ssh_private_key_file=~/.ssh/mongodb_rsa
```

### 22.2.3 Kubernetes Operators

**MongoDB Kubernetes Operator Deployment:**

```yaml
# k8s/mongodb-operator.yaml

apiVersion: v1
kind: Namespace
metadata:
  name: mongodb

---
apiVersion: v1
kind: ServiceAccount
metadata:
  name: mongodb-kubernetes-operator
  namespace: mongodb

---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: mongodb-kubernetes-operator
rules:
  - apiGroups: [""]
    resources: ["pods", "services", "configmaps", "secrets"]
    verbs: ["*"]
  - apiGroups: ["apps"]
    resources: ["statefulsets"]
    verbs: ["*"]
  - apiGroups: ["mongodbcommunity.mongodb.com"]
    resources: ["mongodbcommunity"]
    verbs: ["*"]

---
apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: mongodb-kubernetes-operator
roleRef:
  apiGroup: rbac.authorization.k8s.io
  kind: ClusterRole
  name: mongodb-kubernetes-operator
subjects:
  - kind: ServiceAccount
    name: mongodb-kubernetes-operator
    namespace: mongodb

---
# MongoDB Custom Resource
apiVersion: mongodbcommunity.mongodb.com/v1
kind: MongoDBCommunity
metadata:
  name: mongodb-replica-set
  namespace: mongodb
spec:
  members: 3
  type: ReplicaSet
  version: "7.0.0"

  security:
    authentication:
      modes: ["SCRAM"]

  users:
    - name: admin
      db: admin
      passwordSecretRef:
        name: mongodb-admin-password
      roles:
        - name: root
          db: admin
      scramCredentialsSecretName: mongodb-admin-scram

  statefulSet:
    spec:
      template:
        spec:
          containers:
            - name: mongod
              resources:
                requests:
                  cpu: "2"
                  memory: "8Gi"
                limits:
                  cpu: "4"
                  memory: "16Gi"
      volumeClaimTemplates:
        - metadata:
            name: data-volume
          spec:
            accessModes: ["ReadWriteOnce"]
            resources:
              requests:
                storage: 500Gi
            storageClassName: fast-ssd

  additionalMongodConfig:
    storage:
      wiredTiger:
        engineConfig:
          cacheSizeGB: 8
          journalCompressor: snappy
        collectionConfig:
          blockCompressor: snappy
    net:
      maxIncomingConnections: 1000
    operationProfiling:
      mode: slowOp
      slowOpThresholdMs: 100

---
# Secret for admin password
apiVersion: v1
kind: Secret
metadata:
  name: mongodb-admin-password
  namespace: mongodb
type: Opaque
stringData:
  password: "SecurePassword123!"
```

**MongoDB StatefulSet (Manual Approach):**

```yaml
# k8s/mongodb-statefulset.yaml

apiVersion: v1
kind: Service
metadata:
  name: mongodb
  namespace: mongodb
  labels:
    app: mongodb
spec:
  ports:
    - port: 27017
      name: mongodb
  clusterIP: None
  selector:
    app: mongodb

---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: mongodb
  namespace: mongodb
spec:
  serviceName: mongodb
  replicas: 3
  selector:
    matchLabels:
      app: mongodb
  template:
    metadata:
      labels:
        app: mongodb
    spec:
      terminationGracePeriodSeconds: 30
      containers:
        - name: mongodb
          image: mongo:7.0
          command:
            - mongod
            - --replSet
            - rs0
            - --bind_ip_all
          ports:
            - containerPort: 27017
              name: mongodb
          volumeMounts:
            - name: mongodb-data
              mountPath: /data/db
            - name: mongodb-config
              mountPath: /etc/mongod.conf
              subPath: mongod.conf
          env:
            - name: MONGO_INITDB_ROOT_USERNAME
              valueFrom:
                secretKeyRef:
                  name: mongodb-secret
                  key: username
            - name: MONGO_INITDB_ROOT_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: mongodb-secret
                  key: password
          resources:
            requests:
              cpu: "2"
              memory: "8Gi"
            limits:
              cpu: "4"
              memory: "16Gi"
          livenessProbe:
            exec:
              command:
                - mongosh
                - --eval
                - "db.adminCommand('ping')"
            initialDelaySeconds: 30
            periodSeconds: 10
            timeoutSeconds: 5
          readinessProbe:
            exec:
              command:
                - mongosh
                - --eval
                - "db.adminCommand('ping')"
            initialDelaySeconds: 10
            periodSeconds: 5

        - name: mongodb-sidecar
          image: cvallance/mongo-k8s-sidecar:latest
          env:
            - name: MONGO_SIDECAR_POD_LABELS
              value: "app=mongodb"
            - name: KUBERNETES_MONGO_SERVICE_NAME
              value: "mongodb"
            - name: MONGODB_USERNAME
              valueFrom:
                secretKeyRef:
                  name: mongodb-secret
                  key: username
            - name: MONGODB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: mongodb-secret
                  key: password

      volumes:
        - name: mongodb-config
          configMap:
            name: mongodb-config

  volumeClaimTemplates:
    - metadata:
        name: mongodb-data
      spec:
        accessModes: ["ReadWriteOnce"]
        storageClassName: fast-ssd
        resources:
          requests:
            storage: 500Gi

---
apiVersion: v1
kind: ConfigMap
metadata:
  name: mongodb-config
  namespace: mongodb
data:
  mongod.conf: |
    storage:
      wiredTiger:
        engineConfig:
          cacheSizeGB: 8
    net:
      maxIncomingConnections: 1000
    operationProfiling:
      mode: slowOp
      slowOpThresholdMs: 100

---
apiVersion: v1
kind: Secret
metadata:
  name: mongodb-secret
  namespace: mongodb
type: Opaque
data:
  username: YWRtaW4=  # admin
  password: U2VjdXJlUGFzc3dvcmQxMjMh  # SecurePassword123!
```

## 22.3 Container Orchestration

### 22.3.1 Docker Compose for Development

```yaml
# docker-compose.yml

version: '3.8'

services:
  mongodb-1:
    image: mongo:7.0
    container_name: mongodb-1
    command: ["--replSet", "rs0", "--bind_ip_all", "--port", "27017"]
    ports:
      - "27017:27017"
    volumes:
      - mongodb-1-data:/data/db
      - ./scripts/init-replica.sh:/docker-entrypoint-initdb.d/init-replica.sh
    environment:
      MONGO_INITDB_ROOT_USERNAME: admin
      MONGO_INITDB_ROOT_PASSWORD: password
    networks:
      - mongodb-network
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5

  mongodb-2:
    image: mongo:7.0
    container_name: mongodb-2
    command: ["--replSet", "rs0", "--bind_ip_all", "--port", "27017"]
    ports:
      - "27018:27017"
    volumes:
      - mongodb-2-data:/data/db
    environment:
      MONGO_INITDB_ROOT_USERNAME: admin
      MONGO_INITDB_ROOT_PASSWORD: password
    networks:
      - mongodb-network
    depends_on:
      - mongodb-1
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5

  mongodb-3:
    image: mongo:7.0
    container_name: mongodb-3
    command: ["--replSet", "rs0", "--bind_ip_all", "--port", "27017"]
    ports:
      - "27019:27017"
    volumes:
      - mongodb-3-data:/data/db
    environment:
      MONGO_INITDB_ROOT_USERNAME: admin
      MONGO_INITDB_ROOT_PASSWORD: password
    networks:
      - mongodb-network
    depends_on:
      - mongodb-1
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5

  mongodb-init:
    image: mongo:7.0
    container_name: mongodb-init
    depends_on:
      mongodb-1:
        condition: service_healthy
      mongodb-2:
        condition: service_healthy
      mongodb-3:
        condition: service_healthy
    networks:
      - mongodb-network
    volumes:
      - ./scripts:/scripts
    command: >
      bash -c "
        sleep 5 &&
        mongosh --host mongodb-1:27017 -u admin -p password --authenticationDatabase admin /scripts/init-replica-set.js
      "

volumes:
  mongodb-1-data:
  mongodb-2-data:
  mongodb-3-data:

networks:
  mongodb-network:
    driver: bridge
```

**Replica Set Initialization Script:**

```javascript
// scripts/init-replica-set.js

rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "mongodb-1:27017", priority: 2 },
    { _id: 1, host: "mongodb-2:27017", priority: 1 },
    { _id: 2, host: "mongodb-3:27017", priority: 1 }
  ]
});

// Wait for replica set to initialize
sleep(5000);

// Create application user
db.getSiblingDB('admin').createUser({
  user: 'appuser',
  pwd: 'apppassword',
  roles: [
    { role: 'readWrite', db: 'myapp' },
    { role: 'read', db: 'analytics' }
  ]
});

print('Replica set initialized successfully');
```

### 22.3.2 Persistent Volume Management

```yaml
# k8s/storage-class.yaml

apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
provisioner: kubernetes.io/aws-ebs
parameters:
  type: gp3
  iops: "10000"
  throughput: "500"
  encrypted: "true"
  fsType: ext4
allowVolumeExpansion: true
volumeBindingMode: WaitForFirstConsumer

---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: mongodb-pvc
  namespace: mongodb
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: fast-ssd
  resources:
    requests:
      storage: 500Gi

---
# Backup PVC for snapshots
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: mongodb-backup-pvc
  namespace: mongodb
spec:
  accessModes:
    - ReadWriteMany
  storageClassName: efs-sc
  resources:
    requests:
      storage: 1Ti
```

## 22.4 Blue-Green Deployments

### 22.4.1 Zero-Downtime Upgrade Strategy

```javascript
// Blue-Green deployment orchestration
class BlueGreenDeployment {
  constructor(config) {
    this.blueCluster = config.blueCluster;
    this.greenCluster = config.greenCluster;
    this.loadBalancer = config.loadBalancer;
  }

  async execute() {
    console.log('Starting Blue-Green deployment...');

    try {
      // Step 1: Deploy green cluster
      await this.deployGreenCluster();

      // Step 2: Replicate data to green
      await this.replicateData();

      // Step 3: Warm up green cluster
      await this.warmUpCluster();

      // Step 4: Verify green cluster
      await this.verifyGreenCluster();

      // Step 5: Switch traffic
      await this.switchTraffic();

      // Step 6: Monitor for issues
      await this.monitorTraffic();

      // Step 7: Decommission blue cluster
      await this.decommissionBlueCluster();

      console.log('Blue-Green deployment completed successfully');

    } catch (error) {
      console.error('Deployment failed, rolling back...');
      await this.rollback();
      throw error;
    }
  }

  async deployGreenCluster() {
    console.log('Deploying green cluster...');

    // Use Terraform or Kubernetes to deploy new cluster
    const { exec } = require('child_process');
    const util = require('util');
    const execPromise = util.promisify(exec);

    await execPromise(`
      terraform apply \
        -var="cluster_name=green" \
        -var="mongodb_version=7.0" \
        -auto-approve
    `);
  }

  async replicateData() {
    console.log('Replicating data to green cluster...');

    const { MongoClient } = require('mongodb');

    // Add green nodes to blue replica set temporarily
    const blueClient = await MongoClient.connect(this.blueCluster);
    const admin = blueClient.db('admin');

    const config = await admin.command({ replSetGetConfig: 1 });
    const newConfig = config.config;
    newConfig.version++;

    // Add green members with priority 0
    const greenHosts = [
      'green-mongodb-1:27017',
      'green-mongodb-2:27017',
      'green-mongodb-3:27017'
    ];

    const currentMaxId = Math.max(...newConfig.members.map(m => m._id));

    greenHosts.forEach((host, index) => {
      newConfig.members.push({
        _id: currentMaxId + index + 1,
        host: host,
        priority: 0,
        votes: 0,
        tags: { cluster: 'green' }
      });
    });

    await admin.command({ replSetReconfig: newConfig });

    // Wait for initial sync
    await this.waitForSync(blueClient, greenHosts);

    await blueClient.close();
  }

  async waitForSync(client, hosts) {
    console.log('Waiting for data sync...');

    while (true) {
      const status = await client.db('admin').command({ replSetGetStatus: 1 });

      const greenMembers = status.members.filter(m =>
        hosts.includes(m.name)
      );

      const allSynced = greenMembers.every(m =>
        m.state === 2 && // SECONDARY
        m.syncSourceHost
      );

      if (allSynced) {
        console.log('All green members synced');
        break;
      }

      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  async warmUpCluster() {
    console.log('Warming up green cluster...');

    const greenClient = await MongoClient.connect(this.greenCluster);

    // Run common queries to populate cache
    const db = greenClient.db('production');
    const collections = await db.listCollections().toArray();

    for (const coll of collections) {
      // Read sample documents
      await db.collection(coll.name)
        .find({})
        .limit(1000)
        .toArray();
    }

    await greenClient.close();
  }

  async verifyGreenCluster() {
    console.log('Verifying green cluster...');

    const greenClient = await MongoClient.connect(this.greenCluster);

    // Run health checks
    const checks = {
      connectivity: false,
      replication: false,
      indexes: false,
      dataIntegrity: false
    };

    // Check connectivity
    try {
      await greenClient.db('admin').command({ ping: 1 });
      checks.connectivity = true;
    } catch (error) {
      throw new Error('Green cluster connectivity check failed');
    }

    // Check replication status
    const status = await greenClient.db('admin').command({ replSetGetStatus: 1 });
    const primary = status.members.find(m => m.state === 1);
    checks.replication = !!primary;

    // Verify indexes exist
    const db = greenClient.db('production');
    const collections = await db.listCollections().toArray();

    for (const coll of collections) {
      const indexes = await db.collection(coll.name).indexes();
      if (indexes.length === 0) {
        throw new Error(`Missing indexes on ${coll.name}`);
      }
    }
    checks.indexes = true;

    // Sample data integrity check
    checks.dataIntegrity = await this.validateDataIntegrity();

    await greenClient.close();

    if (!Object.values(checks).every(v => v)) {
      throw new Error('Green cluster verification failed');
    }

    console.log('Green cluster verified successfully');
  }

  async validateDataIntegrity() {
    const blueClient = await MongoClient.connect(this.blueCluster);
    const greenClient = await MongoClient.connect(this.greenCluster);

    try {
      const blueDb = blueClient.db('production');
      const greenDb = greenClient.db('production');

      const collections = await blueDb.listCollections().toArray();

      for (const coll of collections.slice(0, 5)) { // Sample first 5 collections
        const blueCount = await blueDb.collection(coll.name).countDocuments();
        const greenCount = await greenDb.collection(coll.name).countDocuments();

        if (blueCount !== greenCount) {
          console.error(`Count mismatch in ${coll.name}: blue=${blueCount}, green=${greenCount}`);
          return false;
        }
      }

      return true;
    } finally {
      await blueClient.close();
      await greenClient.close();
    }
  }

  async switchTraffic() {
    console.log('Switching traffic to green cluster...');

    // Update load balancer or DNS
    // This example uses AWS ALB target groups

    const AWS = require('aws-sdk');
    const elbv2 = new AWS.ELBv2({ region: 'us-east-1' });

    // Deregister blue targets
    await elbv2.deregisterTargets({
      TargetGroupArn: this.loadBalancer.targetGroupArn,
      Targets: this.blueCluster.targets
    }).promise();

    // Register green targets
    await elbv2.registerTargets({
      TargetGroupArn: this.loadBalancer.targetGroupArn,
      Targets: this.greenCluster.targets
    }).promise();

    // Wait for health checks
    await this.waitForHealthy(this.greenCluster.targets);

    console.log('Traffic switched to green cluster');
  }

  async waitForHealthy(targets) {
    const AWS = require('aws-sdk');
    const elbv2 = new AWS.ELBv2({ region: 'us-east-1' });

    while (true) {
      const health = await elbv2.describeTargetHealth({
        TargetGroupArn: this.loadBalancer.targetGroupArn,
        Targets: targets
      }).promise();

      const allHealthy = health.TargetHealthDescriptions.every(
        t => t.TargetHealth.State === 'healthy'
      );

      if (allHealthy) {
        console.log('All targets healthy');
        break;
      }

      await new Promise(resolve => setTimeout(resolve, 10000));
    }
  }

  async monitorTraffic() {
    console.log('Monitoring traffic for 5 minutes...');

    const monitorDuration = 5 * 60 * 1000; // 5 minutes
    const startTime = Date.now();

    while (Date.now() - startTime < monitorDuration) {
      // Check error rates, latency, etc.
      const metrics = await this.getMetrics();

      if (metrics.errorRate > 0.01) { // 1% error rate
        throw new Error('High error rate detected');
      }

      await new Promise(resolve => setTimeout(resolve, 30000)); // Check every 30s
    }

    console.log('Traffic monitoring completed successfully');
  }

  async getMetrics() {
    // Integration with monitoring system
    return {
      errorRate: 0.001,
      latencyP99: 150,
      throughput: 1000
    };
  }

  async decommissionBlueCluster() {
    console.log('Decommissioning blue cluster...');

    // Keep blue cluster running for 24 hours as backup
    console.log('Blue cluster will be kept for 24 hours for potential rollback');

    setTimeout(async () => {
      const { exec } = require('child_process');
      const util = require('util');
      const execPromise = util.promisify(exec);

      await execPromise(`
        terraform destroy \
          -var="cluster_name=blue" \
          -auto-approve
      `);

      console.log('Blue cluster decommissioned');
    }, 24 * 60 * 60 * 1000);
  }

  async rollback() {
    console.log('Rolling back to blue cluster...');

    // Switch traffic back to blue
    const AWS = require('aws-sdk');
    const elbv2 = new AWS.ELBv2({ region: 'us-east-1' });

    await elbv2.deregisterTargets({
      TargetGroupArn: this.loadBalancer.targetGroupArn,
      Targets: this.greenCluster.targets
    }).promise();

    await elbv2.registerTargets({
      TargetGroupArn: this.loadBalancer.targetGroupArn,
      Targets: this.blueCluster.targets
    }).promise();

    console.log('Rolled back to blue cluster');
  }
}
```

## 22.5 Production Readiness Checklist

### 22.5.1 Security Hardening Checklist

```javascript
// Automated security audit script
class SecurityAudit {
  async runAudit(mongoUri) {
    const client = await MongoClient.connect(mongoUri);
    const admin = client.db('admin');

    const report = {
      timestamp: new Date(),
      checks: []
    };

    // Check 1: Authentication enabled
    report.checks.push(
      await this.checkAuthentication(admin)
    );

    // Check 2: Authorization configured
    report.checks.push(
      await this.checkAuthorization(admin)
    );

    // Check 3: TLS/SSL enabled
    report.checks.push(
      await this.checkTLS(client)
    );

    // Check 4: Audit logging enabled
    report.checks.push(
      await this.checkAuditLog(admin)
    );

    // Check 5: Network encryption
    report.checks.push(
      await this.checkNetworkEncryption(admin)
    );

    // Check 6: Strong passwords
    report.checks.push(
      await this.checkPasswordStrength(admin)
    );

    // Check 7: Least privilege principle
    report.checks.push(
      await this.checkRoles(admin)
    );

    await client.close();

    this.printReport(report);
    return report;
  }

  async checkAuthentication(admin) {
    try {
      const serverStatus = await admin.command({ serverStatus: 1 });
      const authEnabled = serverStatus.security?.authentication?.enabled;

      return {
        check: 'Authentication',
        passed: authEnabled,
        message: authEnabled ? 'Authentication is enabled' : 'Authentication is disabled (CRITICAL)'
      };
    } catch (error) {
      return {
        check: 'Authentication',
        passed: false,
        message: 'Unable to check authentication status',
        error: error.message
      };
    }
  }

  async checkAuthorization(admin) {
    const users = await admin.command({ usersInfo: 1 });
    const hasUsers = users.users.length > 0;

    return {
      check: 'Authorization',
      passed: hasUsers,
      message: hasUsers ?
        `${users.users.length} users configured` :
        'No users configured (CRITICAL)',
      userCount: users.users.length
    };
  }

  async checkTLS(client) {
    const uri = client.s.url;
    const tlsEnabled = uri.includes('tls=true') || uri.includes('ssl=true');

    return {
      check: 'TLS/SSL',
      passed: tlsEnabled,
      message: tlsEnabled ?
        'TLS/SSL is enabled' :
        'TLS/SSL is not enabled (HIGH)'
    };
  }

  async checkAuditLog(admin) {
    try {
      const cmdLineOpts = await admin.command({ getCmdLineOpts: 1 });
      const auditEnabled = !!cmdLineOpts.parsed?.auditLog;

      return {
        check: 'Audit Logging',
        passed: auditEnabled,
        message: auditEnabled ?
          'Audit logging is enabled' :
          'Audit logging is not enabled (MEDIUM)'
      };
    } catch (error) {
      return {
        check: 'Audit Logging',
        passed: false,
        message: 'Unable to check audit log configuration'
      };
    }
  }

  async checkNetworkEncryption(admin) {
    try {
      const serverStatus = await admin.command({ serverStatus: 1 });
      const encrypted = serverStatus.security?.encryptionAtRest?.enabled;

      return {
        check: 'Encryption at Rest',
        passed: encrypted,
        message: encrypted ?
          'Encryption at rest is enabled' :
          'Encryption at rest is not enabled (HIGH)'
      };
    } catch (error) {
      return {
        check: 'Encryption at Rest',
        passed: false,
        message: 'Unable to check encryption status'
      };
    }
  }

  async checkPasswordStrength(admin) {
    // Check password policy
    const users = await admin.command({ usersInfo: 1 });
    const hasWeakPasswords = users.users.some(u =>
      u.mechanisms && u.mechanisms.includes('MONGODB-CR')
    );

    return {
      check: 'Password Strength',
      passed: !hasWeakPasswords,
      message: hasWeakPasswords ?
        'Weak authentication mechanisms detected (MEDIUM)' :
        'Strong authentication mechanisms in use (SCRAM)'
    };
  }

  async checkRoles(admin) {
    const users = await admin.command({ usersInfo: 1 });
    const hasRootUsers = users.users.filter(u =>
      u.roles.some(r => r.role === 'root')
    );

    return {
      check: 'Least Privilege',
      passed: hasRootUsers.length <= 2,
      message: hasRootUsers.length > 2 ?
        `Too many root users: ${hasRootUsers.length} (MEDIUM)` :
        'Appropriate number of privileged users',
      rootUserCount: hasRootUsers.length
    };
  }

  printReport(report) {
    console.log('\n=== SECURITY AUDIT REPORT ===\n');
    console.log(`Timestamp: ${report.timestamp}\n`);

    const passed = report.checks.filter(c => c.passed).length;
    const total = report.checks.length;

    console.log(`Overall: ${passed}/${total} checks passed\n`);

    for (const check of report.checks) {
      const status = check.passed ? '✓ PASS' : '✗ FAIL';
      console.log(`${status} - ${check.check}`);
      console.log(`  ${check.message}\n`);
    }
  }
}

// Usage
const audit = new SecurityAudit();
audit.runAudit('mongodb://admin:password@localhost:27017/admin');
```

### 22.5.2 Performance Baseline

```javascript
// Performance baseline establishment
class PerformanceBaseline {
  constructor(mongoUri) {
    this.mongoUri = mongoUri;
  }

  async establish() {
    const client = await MongoClient.connect(this.mongoUri);

    const baseline = {
      timestamp: new Date(),
      metrics: {}
    };

    // Collect various performance metrics
    baseline.metrics.serverStatus = await this.getServerStatus(client);
    baseline.metrics.replicationLag = await this.getReplicationLag(client);
    baseline.metrics.indexUsage = await this.getIndexUsage(client);
    baseline.metrics.queryPerformance = await this.getQueryPerformance(client);
    baseline.metrics.connectionStats = await this.getConnectionStats(client);

    await client.close();

    // Save baseline for future comparison
    fs.writeFileSync(
      '/var/log/mongodb/performance-baseline.json',
      JSON.stringify(baseline, null, 2)
    );

    this.printBaseline(baseline);
    return baseline;
  }

  async getServerStatus(client) {
    const status = await client.db('admin').command({ serverStatus: 1 });

    return {
      connections: {
        current: status.connections.current,
        available: status.connections.available
      },
      opcounters: status.opcounters,
      memory: {
        resident: status.mem.resident,
        virtual: status.mem.virtual,
        mapped: status.mem.mapped
      },
      wiredTiger: {
        cacheSize: status.wiredTiger?.cache['maximum bytes configured'],
        cacheUsed: status.wiredTiger?.cache['bytes currently in the cache']
      }
    };
  }

  async getReplicationLag(client) {
    try {
      const status = await client.db('admin').command({ replSetGetStatus: 1 });
      const primary = status.members.find(m => m.state === 1);
      const secondaries = status.members.filter(m => m.state === 2);

      const maxLag = Math.max(...secondaries.map(s =>
        (primary.optimeDate - s.optimeDate) / 1000
      ));

      return {
        maxLag,
        avgLag: secondaries.reduce((sum, s) =>
          sum + (primary.optimeDate - s.optimeDate) / 1000, 0
        ) / secondaries.length
      };
    } catch (error) {
      return { error: 'Not a replica set' };
    }
  }

  async getIndexUsage(client) {
    const db = client.db('production');
    const collections = await db.listCollections().toArray();

    const indexStats = [];

    for (const coll of collections) {
      const stats = await db.collection(coll.name).aggregate([
        { $indexStats: {} }
      ]).toArray();

      indexStats.push({
        collection: coll.name,
        indexes: stats
      });
    }

    return indexStats;
  }

  async getQueryPerformance(client) {
    const db = client.db('production');
    const profiling = await db.command({ profile: -1 });

    return {
      slowms: profiling.slowms,
      sampleRate: profiling.sampleRate
    };
  }

  async getConnectionStats(client) {
    const stats = await client.db('admin').command({ connPoolStats: 1 });
    return stats;
  }

  printBaseline(baseline) {
    console.log('\n=== PERFORMANCE BASELINE ===\n');
    console.log(JSON.stringify(baseline, null, 2));
  }
}
```

## Chapter Summary

In this chapter, we covered production deployment patterns for MongoDB:

- **Deployment Architectures**: We explored single-region, multi-region, hybrid cloud, and edge deployment patterns, understanding trade-offs between availability, latency, and complexity.

- **Infrastructure as Code**: We implemented complete MongoDB deployments using Terraform for AWS infrastructure, Ansible for configuration management, and Kubernetes operators for container orchestration.

- **Container Orchestration**: We deployed MongoDB in Docker and Kubernetes environments with proper StatefulSet configurations, persistent volume management, and sidecar patterns for automation.

- **Blue-Green Deployments**: We implemented zero-downtime upgrade strategies using blue-green deployment patterns with automated traffic switching and rollback capabilities.

- **Production Readiness**: We created comprehensive checklists and automated audits for security hardening, monitoring setup, backup verification, and performance baseline establishment.

Modern MongoDB deployments require automation, testing, and comprehensive monitoring. Infrastructure as Code practices ensure reproducible and reliable deployments.

## Review Questions

1. **Compare single-region vs multi-region deployment architectures.**
   - What are the trade-offs in terms of availability, latency, and cost?

2. **Why use Infrastructure as Code instead of manual configuration?**
   - What are the key benefits and potential challenges?

3. **Explain the importance of StatefulSets in Kubernetes for MongoDB.**
   - How do they differ from Deployments?

4. **Describe the blue-green deployment process for MongoDB.**
   - What verification steps are critical before switching traffic?

5. **What security checks should be included in a production readiness audit?**
   - Which are most critical and why?

6. **How would you implement zero-downtime upgrades for a replica set?**
   - What potential issues might arise?

7. **Compare Terraform vs Ansible for MongoDB infrastructure management.**
   - When would you use one over the other?

8. **What metrics should be collected as part of a performance baseline?**
   - How would you use this baseline in production monitoring?

9. **Design a hybrid cloud deployment for regulatory compliance.**
   - How would you handle data residency requirements?

10. **What are the key considerations for running MongoDB in Kubernetes?**
    - What challenges are unique to stateful applications?

## Practical Exercise

Implement a complete production deployment:

1. Create Terraform configuration for AWS infrastructure
2. Write Ansible playbooks for MongoDB configuration
3. Deploy a replica set using Kubernetes StatefulSets
4. Implement a Docker Compose development environment
5. Create a blue-green deployment automation script
6. Write security audit automation
7. Establish performance baselines
8. Implement automated backup verification
9. Create comprehensive deployment documentation
10. Test disaster recovery procedures

Practice by:
- Deploying to multiple cloud providers
- Implementing automated rollback procedures
- Testing failover scenarios
- Measuring deployment times
- Optimizing resource utilization
