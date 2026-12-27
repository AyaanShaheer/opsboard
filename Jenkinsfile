
pipeline {
  agent any

  options {
    timeout(time: 15, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '10'))
  }

  environment {
    PATH          = "/usr/local/bin:${env.PATH}"
    NAMESPACE     = "opsboard"
    KIND_CLUSTER  = "opsboard"
    IMAGE_TAG     = "${env.BUILD_NUMBER}"
    API_IMAGE     = "opsboard-api:${env.BUILD_NUMBER}"
    WEB_IMAGE     = "opsboard-web:${env.BUILD_NUMBER}"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        sh 'git rev-parse --short HEAD'
      }
    }

    stage('Test Backend') {
      steps {
        sh '''
          docker run --rm \
            -v "$PWD/backend:/src:ro" \
            node:24-alpine \
            sh -c "cp -r /src /app && cd /app && npm ci && npm test"
        '''
      }
    }

    stage('Build Docker Images') {
      steps {
        sh '''
          docker build -t "$API_IMAGE" ./backend
          docker build -t "$WEB_IMAGE" ./frontend
        '''
      }
    }

    stage('Load Images into Kind') {
      steps {
        sh '''
          kind load docker-image "$API_IMAGE" --name "$KIND_CLUSTER"
          kind load docker-image "$WEB_IMAGE" --name "$KIND_CLUSTER"
        '''
      }
    }

    stage('Deploy to Kubernetes') {
      steps {
        withCredentials([string(credentialsId: 'opsboard-kubeconfig-b64', variable: 'KUBECONFIG_B64')]) {
          sh '''
            set +x
            TMP_KC=$(mktemp)
            trap 'rm -f "$TMP_KC"' EXIT
            printf '%s' "$KUBECONFIG_B64" | base64 -d > "$TMP_KC"
            chmod 600 "$TMP_KC"
            export KUBECONFIG="$TMP_KC"
            set -x

            rm -rf .deploy-tmp && mkdir -p .deploy-tmp
            cp k8s/0[1-7]-*.yaml .deploy-tmp/

            sed -i "s|opsboard-api:local|${API_IMAGE}|g" .deploy-tmp/04-backend.yaml
            sed -i "s|opsboard-web:local|${WEB_IMAGE}|g" .deploy-tmp/05-frontend.yaml

            kubectl apply -f .deploy-tmp/ -n "$NAMESPACE"
            rm -rf .deploy-tmp
          '''
        }
      }
    }

    stage('Verify Rollout') {
      steps {
        withCredentials([string(credentialsId: 'opsboard-kubeconfig-b64', variable: 'KUBECONFIG_B64')]) {
          sh '''
            set +x
            TMP_KC=$(mktemp)
            trap 'rm -f "$TMP_KC"' EXIT
            printf '%s' "$KUBECONFIG_B64" | base64 -d > "$TMP_KC"
            chmod 600 "$TMP_KC"
            export KUBECONFIG="$TMP_KC"
            set -x

            kubectl rollout status deployment/postgres -n "$NAMESPACE" --timeout=120s
            kubectl rollout status deployment/backend  -n "$NAMESPACE" --timeout=120s
            kubectl rollout status deployment/frontend -n "$NAMESPACE" --timeout=120s
            kubectl get pods,svc,ingress,hpa -n "$NAMESPACE"
          '''
        }
      }
    }

    stage('Smoke Test') {
      steps {
        sh '''
          curl -fsS http://127.0.0.1/api/health && echo
          curl -fsS http://127.0.0.1/api/ready  && echo
          curl -fsS http://127.0.0.1/api/meta   && echo
        '''
      }
    }
  }

  post {
    always {
      sh 'rm -rf .deploy-tmp'
    }
    success {
      echo "OpsBoard build #${env.BUILD_NUMBER} deployed cleanly to namespace ${env.NAMESPACE}."
    }
    failure {
      echo "Pipeline failed on build #${env.BUILD_NUMBER}. Check stage logs above."
    }
  }
}


