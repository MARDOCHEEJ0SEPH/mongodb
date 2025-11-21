#!/bin/bash

# MongoDB Exercises Progress Verification Script

echo "=========================================="
echo "MongoDB Exercise Progress Verification"
echo "=========================================="
echo ""

BASE_DIR="/home/user/mongodb/exercises"
TOTAL_CHAPTERS=25

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Count files
echo -e "${BLUE}File Structure Verification:${NC}"
echo ""

for i in $(seq -f "%02g" 1 $TOTAL_CHAPTERS); do
    chapter_dir="${BASE_DIR}/chapter${i}"

    if [ -d "$chapter_dir" ]; then
        exercises_exists=""
        solutions_exists=""
        readme_exists=""
        data_exists=""

        [ -f "${chapter_dir}/exercises.md" ] && exercises_exists="✓" || exercises_exists="✗"
        [ -f "${chapter_dir}/solutions.md" ] && solutions_exists="✓" || solutions_exists="✗"
        [ -f "${chapter_dir}/README.md" ] && readme_exists="✓" || readme_exists="✗"
        [ -d "${chapter_dir}/data" ] && data_exists="✓" || data_exists="✗"

        status="$exercises_exists $solutions_exists $readme_exists $data_exists"

        if [[ "$status" == *"✗"* ]]; then
            echo -e "${YELLOW}Chapter ${i}: ${status}${NC}"
        else
            echo -e "${GREEN}Chapter ${i}: ${status}${NC}"
        fi
    else
        echo -e "Chapter ${i}: ✗ Directory not found"
    fi
done

echo ""
echo "Legend: [exercises.md] [solutions.md] [README.md] [data/]"
echo ""

# Count total files
echo -e "${BLUE}Statistics:${NC}"
echo ""

md_count=$(find "$BASE_DIR" -name "*.md" | wc -l)
sh_count=$(find "$BASE_DIR" -name "*.sh" | wc -l)
json_count=$(find "$BASE_DIR" -name "*.json" | wc -l)
total_files=$((md_count + sh_count + json_count))

echo "Markdown files (.md):     $md_count"
echo "Shell scripts (.sh):      $sh_count"
echo "JSON data files (.json):  $json_count"
echo "--------------------------------"
echo "Total files:              $total_files"
echo ""

# Check for key files
echo -e "${BLUE}Key Files:${NC}"
echo ""

key_files=(
    "README.md"
    "EXERCISES_GUIDE.md"
    "verify_progress.sh"
)

for file in "${key_files[@]}"; do
    if [ -f "${BASE_DIR}/${file}" ]; then
        echo -e "${GREEN}✓${NC} ${file}"
    else
        echo -e "✗ ${file} (missing)"
    fi
done

echo ""

# Chapter-specific checks
echo -e "${BLUE}Detailed Content Verification:${NC}"
echo ""

chapters_with_detailed_content=(1 2 6)

for ch in "${chapters_with_detailed_content[@]}"; do
    chapter_num=$(printf "%02d" $ch)
    chapter_dir="${BASE_DIR}/chapter${chapter_num}"

    if [ -f "${chapter_dir}/exercises.md" ]; then
        line_count=$(wc -l < "${chapter_dir}/exercises.md")
        echo -e "${GREEN}✓${NC} Chapter ${chapter_num}: exercises.md ($line_count lines)"
    fi
done

echo ""
echo -e "${BLUE}Sample Data Verification:${NC}"
echo ""

# Check for sample data in key chapters
for i in 1 2 3 4 5 6; do
    chapter_num=$(printf "%02d" $i)
    data_dir="${BASE_DIR}/chapter${chapter_num}/data"

    if [ -d "$data_dir" ]; then
        file_count=$(find "$data_dir" -type f | wc -l)
        echo "Chapter ${chapter_num}: $file_count data files"
    fi
done

echo ""
echo "=========================================="
echo -e "${GREEN}Verification Complete!${NC}"
echo "=========================================="
echo ""
echo "Next Steps:"
echo "  1. Start with: cd chapter01"
echo "  2. Read: cat README.md"
echo "  3. Begin exercises: cat exercises.md"
echo "  4. Import data: cd data && ./import_data.sh"
echo ""
