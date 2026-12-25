#!/bin/bash

# ==========================================
# Author:         Quach Dac Duc Manh
# Email:          quachdacducmanhk16@siu.edu.vn
# Phone:          +84 396 677 325
# -----------------------------------
# Created:        2026-12-25
# LastEditTime:   2026-12-25
# Version:        1.0
# Status:         New
# ==========================================

export project_name="vista-admin"
export image_name="registry.gitlab.com/meu-solutions.com/vista/frontend"
export environment_name="production"

export image_tag="production"
export port_mapping_app="8139"

export mount_data_folder="/mnt/data"
export env_file="/home/gitlab-runner/vista-admin/.env"

export PROJECT_NAME="$project_name"
export ENVIRONMENT_NAME="$environment_name"

export IMAGE_TAG="$image_tag"
export PORT_APP="$port_mapping_app"

export MOUNT_DATA_FOLDER="$mount_data_folder"
export ENV_FILE="$env_file"

export APP_URL="http://127.0.0.1:${port_mapping_app}"
