#!/bin/bash
# Prints every page you host and whether the index lists it. Writes nothing:
# this repo is public, so names of unlisted pages must stay out of it.
set -euo pipefail
gh api 'user/repos?per_page=100&affiliation=owner' --paginate --jq '
    .[] | select(.has_pages and .name != "wbern.github.io")
    | [(if .visibility == "public" and (.topics | index("showcase")) then "listed" else "NOT LISTED" end), .visibility, .name]
    | @tsv' | sort | column -t -s $'\t'
