import JSZip from 'jszip';

async function buildMinimalDocx(documentXml, extraFiles = {}) {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
    </Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
    </Relationships>`
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>${documentXml}</w:body>
    </w:document>`
  );

  Object.entries(extraFiles).forEach(([path, content]) => {
    zip.file(path, content);
  });

  return zip.generateAsync({ type: 'arraybuffer' });
}

export async function createTablesDocxFixture() {
  return buildMinimalDocx(
    `<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Cell A1</w:t></w:r></w:p></w:tc></w:tr></w:tbl>`
  );
}

export async function createImagesDocxFixture() {
  return buildMinimalDocx(
    `<w:p><w:r><w:drawing><w:inline/></w:drawing></w:r></w:p>`
  );
}

export async function createListsDocxFixture() {
  return buildMinimalDocx(
    `<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Bullet item 1</w:t></w:r></w:p>`
  );
}

export async function createHeadersDocxFixture() {
  return buildMinimalDocx(
    `<w:p><w:r><w:t>Body with header</w:t></w:r></w:p>`,
    {
      'word/header1.xml': `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>Header Text</w:t></w:r></w:p></w:hdr>`
    }
  );
}

export async function createTrackedChangesDocxFixture() {
  return buildMinimalDocx(
    `<w:p><w:ins w:id="1" w:author="Reviewer"><w:r><w:t>Inserted clause</w:t></w:r></w:ins></w:p>`
  );
}
