#!/usr/bin/env bash
# Read-only pull of the WordPress site into a local backup folder (outside the repo).
#
#   WP_SSH="user@host" WP_SSH_PORT=18765 WP_SSH_KEY=~/.ssh/key WP_ROOT="~/www/site/public_html" \
#     scripts/wp/pull.sh /path/to/backup-dir
#
# Nothing on the server is changed. The backup contains private posts and commenter
# details: keep it out of git.
set -euo pipefail

OUT="${1:?usage: pull.sh <backup-dir>}"
: "${WP_SSH:?set WP_SSH}" "${WP_ROOT:?set WP_ROOT}"
PORT="${WP_SSH_PORT:-22}"
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT/json"

R() { ssh ${WP_SSH_KEY:+-i "$WP_SSH_KEY"} -p "$PORT" -o IdentitiesOnly=yes "$WP_SSH" "cd $WP_ROOT && $1"; }

R "wp db export - --single-transaction" > "$OUT/db.sql"
R "wp export --stdout" > "$OUT/wordpress-export.xml"
F=ID,post_type,post_status,post_name,post_title,post_date,post_date_gmt,post_modified_gmt,post_excerpt,post_author,post_parent,menu_order,comment_status,post_password,guid,post_content
R "wp post list --post_type=post,page --post_status=any --fields=$F --format=json" > "$OUT/json/posts.json"
R "wp post list --post_type=attachment --post_status=any --fields=ID,post_name,post_title,post_excerpt,post_parent,post_mime_type,post_date_gmt,guid --format=json" > "$OUT/json/attachments.json"
R "wp comment list --status=approve --fields=comment_ID,comment_post_ID,comment_parent,comment_author,comment_author_url,comment_date_gmt,comment_content,comment_type --format=json" > "$OUT/json/comments.json"
R "wp term list category --fields=term_id,name,slug,description,parent,count --format=json" > "$OUT/json/categories.json"
R "wp term list post_tag --fields=term_id,name,slug,description,count --format=json" > "$OUT/json/tags.json"
R "wp menu item list nav --fields=db_id,menu_item_parent,position,type,object,object_id,title,url --format=json" > "$OUT/json/menu.json"
R 'P=$(wp db prefix); wp db query "SELECT p.ID, GROUP_CONCAT(CASE WHEN tt.taxonomy=\"category\" THEN t.slug END), GROUP_CONCAT(CASE WHEN tt.taxonomy=\"post_tag\" THEN t.slug END), MAX(CASE WHEN pm.meta_key=\"_thumbnail_id\" THEN pm.meta_value END) FROM ${P}posts p LEFT JOIN ${P}term_relationships tr ON tr.object_id=p.ID LEFT JOIN ${P}term_taxonomy tt ON tt.term_taxonomy_id=tr.term_taxonomy_id LEFT JOIN ${P}terms t ON t.term_id=tt.term_id LEFT JOIN ${P}postmeta pm ON pm.post_id=p.ID AND pm.meta_key=\"_thumbnail_id\" WHERE p.post_type IN (\"post\",\"page\") GROUP BY p.ID" --skip-column-names' > "$OUT/json/post-terms-thumbs.tsv"
R "wp eval-file - 2>/dev/null" < "$HERE/export.php" > "$OUT/json/rendered.json"
R "tar cf - wp-content/uploads" > "$OUT/uploads.tar"
mkdir -p "$OUT/extracted" && tar xf "$OUT/uploads.tar" -C "$OUT/extracted"
( cd "$OUT" && sha256sum db.sql wordpress-export.xml uploads.tar json/* > SHA256SUMS )
echo "Pulled to $OUT"
