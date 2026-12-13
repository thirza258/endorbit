const fs = require('fs');
const path = require('path');

const srcDir = '/home/thirzq/endorbit/endorbit-frontend/src';
const files = fs.readdirSync(srcDir, { recursive: true });
const tsxFiles = files.filter(f => f.endsWith('.tsx') || f.endsWith('.ts'));

const strings = new Set();

// Pattern 1: JSX text content like <p>Some text</p> or <span>text</span>
const jsxPattern = /<[^>]*>([^<>"'${}\n]+)<\/[^>]*>/g;

// Pattern 2: attribute values like title="text", placeholder="text", aria-label="text"
const attrPattern = /(?:title|placeholder|aria-label|alt)="([^"]*)"/g;

// Pattern 3: direct string literals in JSX children: "text"
const directPattern = /["']([A-Za-z][\w\s]{2,})["']/g;

for (const file of tsxFiles) {
  const filePath = path.join(srcDir, file);
  if (!fs.statSync(filePath).isFile()) continue;
  const content = fs.readFileSync(filePath, 'utf-8');
  
  // Match JSX child text
  let match;
  while ((match = jsxPattern.exec(content)) !== null) {
    const text = match[1].trim();
    if (text && text.length > 1 && text.length < 200) {
      strings.add(text);
    }
  }
  
  // Match attribute values
  while ((match = attrPattern.exec(content)) !== null) {
    const text = match[1].trim();
    if (text && text.length > 1 && text.length < 200) {
      strings.add(text);
    }
  }
  
  // Match direct string literals
  while ((match = directPattern.exec(content)) !== null) {
    const text = match[1].trim();
    if (text && text.length > 1 && text.length < 200) {
      strings.add(text);
    }
  }
}

console.log(`Extracted ${strings.size} unique strings`);
console.log('\n--- All strings ---');
for (const s of strings) {
  console.log(`"${s}",`);
}
