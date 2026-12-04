<?php
/**
 * Read-only WordPress export. Run on the WordPress server with WP-CLI:
 *
 *   wp eval-file - < scripts/wp/export.php > rendered.json
 *
 * Prints JSON with the HTML WordPress actually shows visitors (after the_content filters),
 * the theme's excerpts, sidebar widgets, comment HTML, authors, media details and site
 * settings. It reads only: nothing is written to the database or the filesystem.
 */
$out = ['posts' => [], 'users' => [], 'comments' => [], 'sidebar' => [], 'media' => [], 'settings' => []];

$posts = get_posts(['post_type' => ['post', 'page'], 'post_status' => 'any', 'numberposts' => -1]);
foreach ($posts as $p) {
    $GLOBALS['post'] = $p;
    setup_postdata($p);
    $out['posts'][] = [
        'ID' => $p->ID,
        'rendered' => apply_filters('the_content', $p->post_content),
        'title_rendered' => get_the_title($p),
        'excerpt' => function_exists('oceanwp_excerpt') ? oceanwp_excerpt(30) : null,
    ];
}
wp_reset_postdata();

$sidebars = get_option('sidebars_widgets');
$wb = get_option('widget_block');
foreach (($sidebars['sidebar'] ?? []) as $id) {
    $n = (int) str_replace('block-', '', $id);
    $raw = $wb[$n]['content'] ?? '';
    $out['sidebar'][] = ['id' => $id, 'raw' => $raw, 'rendered' => do_blocks($raw)];
}

$authorIds = array_unique(array_map(fn($p) => $p->post_author, $posts));
foreach ($authorIds as $uid) {
    $u = get_userdata($uid);
    if ($u) {
        $out['users'][] = [
            'ID' => $u->ID,
            'display_name' => $u->display_name,
            'slug' => $u->user_nicename,
            'description' => get_the_author_meta('description', $u->ID),
            'avatar' => get_avatar_url($u->ID, ['size' => 150]),
        ];
    }
}

foreach (get_comments(['status' => 'approve']) as $c) {
    $out['comments'][] = [
        'comment_ID' => $c->comment_ID,
        'rendered' => apply_filters('comment_text', $c->comment_content, $c, []),
        'avatar' => get_avatar_url($c, ['size' => 150]),
    ];
}

foreach (get_posts(['post_type' => 'attachment', 'post_status' => 'any', 'numberposts' => -1]) as $a) {
    $meta = wp_get_attachment_metadata($a->ID) ?: [];
    $out['media'][] = [
        'ID' => $a->ID,
        'file' => get_post_meta($a->ID, '_wp_attached_file', true),
        'alt' => get_post_meta($a->ID, '_wp_attachment_image_alt', true),
        'width' => $meta['width'] ?? null,
        'height' => $meta['height'] ?? null,
        'sizes' => array_map(fn($s) => ['file' => $s['file'], 'width' => $s['width'], 'height' => $s['height']], $meta['sizes'] ?? []),
    ];
}

$out['settings'] = [
    'blogname' => get_option('blogname'),
    'blogdescription' => get_option('blogdescription'),
    'posts_per_page' => (int) get_option('posts_per_page'),
    'date_format' => get_option('date_format'),
    'timezone_string' => get_option('timezone_string'),
    'gmt_offset' => get_option('gmt_offset'),
    'start_of_week' => (int) get_option('start_of_week'),
    'site_icon' => get_site_icon_url(512),
    'top_bar_content' => get_theme_mod('ocean_top_bar_content'),
    'footer_copyright' => get_theme_mod('ocean_footer_copyright_text'),
    'blog_excerpt_length' => get_theme_mod('ocean_blog_entry_excerpt_length', 30),
];

echo wp_json_encode($out, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
