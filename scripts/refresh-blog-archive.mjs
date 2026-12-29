// Keep real links in the original HTML, including when the JSON feed cannot load.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const start = '            <!-- sz-archive:start -->';
const end = '            <!-- sz-archive:end -->';
const escapeText = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const updates = [];
for (const prefix of ['', 'en/']) {
  const page = prefix + 'blog.html';
  const source = fs.readFileSync(page, 'utf8');
  const posts = JSON.parse(fs.readFileSync(prefix + 'content/blog/index.json', 'utf8'));
  assert(Array.isArray(posts) && posts.length, 'Missing posts in ' + page);
  assert(source.split(start).length === 2 && source.split(end).length === 2 &&
    source.indexOf(start) < source.indexOf(end), 'Invalid archive markers in ' + page);
  const seen = new Set();
  const items = [];
  for (const {slug, title} of posts) {
    assert(typeof slug === 'string' && /^[A-Za-z0-9_-]+$/.test(slug) && !seen.has(slug), 'Invalid or duplicate slug');
    assert(typeof title === 'string' && title.trim(), 'Missing post title');
    seen.add(slug);
    const target = prefix + 'post/' + slug;
    // Editorial drafts without a built article must never become broken static links.
    if (!fs.existsSync(target + '.html')) continue;
    items.push('                  <li><a href="/' + target + '">' + escapeText(title.trim()) + '</a></li>');
  }
  assert(items.length, 'No published posts for ' + page);
  const label = prefix ? 'All posts' : 'Все публикации';
  const html = [
    start,
    '            <details class="blog-side-panel sz-archive">',
    '              <summary>' + label + ' (' + items.length + ')</summary>',
    '              <ul>', ...items, '              </ul>', '            </details>', end
  ].join('\n');
  const after = source.slice(0, source.indexOf(start)) + html + source.slice(source.indexOf(end)+end.length);
  if (after !== source) updates.push([page, after]);
  console.log(page, items.length, 'published links');
}
if (process.argv.includes('--check')) assert(!updates.length, 'Regenerate the blog archives');
else for (const [page, after] of updates) fs.writeFileSync(page, after);
