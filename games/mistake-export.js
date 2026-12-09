const entities = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' };
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);
const encoder = new TextEncoder();
const heading = '像素知识对战 · 错题集';

function sections(record) {
  const date = record.result?.finishedAt ? new Date(record.result.finishedAt).toLocaleString('zh-CN') : record.date;
  return [
    [heading, [date, record.bankName, record.players?.map(p=>p.name).filter(Boolean).join(' / ')].filter(Boolean)],
    ...record.history.map((row, i) => {
      const q = row.question;
      const options = q.options || [];
      const show = key => key ? key + ' · ' + (options.find(o => o.key === key)?.text || '') : '未答';
      const player = record.players?.[row.player]?.name;
      return ['第 ' + (row.order || i + 1) + ' 题' + (player ? ' · '+player : ''), [
        q.question, ...options.map(o=>o.key+'. '+o.text),
        '作答 '+show(row.answer), '正确答案 '+show(q.correctAnswer),
        '解析 '+(q.explanation || '本题没有文字解析，请回到游戏查看原题。')
      ], q];
    }),
    ...(!record.history.length ? [['本局没有错题或未答题。', []]] : [])
  ];
}

export function printMistakes(record) {
  const page = document.createElement('iframe');
  page.title = '错题集打印预览';
  page.style.cssText = 'position:fixed;width:1px;height:1px;bottom:0;right:0;border:0';
  page.onload = () => {
    page.contentWindow.addEventListener('afterprint', () => page.remove(), { once:true });
    page.contentWindow.print();
  };
  const pictures = q => {
    const fragment = new DOMParser().parseFromString([q?.stemHTML, q?.optionImages, q?.solutionHTML].join(''), 'text/html');
    return [...fragment.images].flatMap(image => {
      const path = image.getAttribute('src')?.match(/(?:^|\/)question-banks\/images\/([a-f0-9]+\.png)$/i);
      return path ? ['<img src="/games/question-banks/images/'+path[1]+'" alt="原题配图">'] : [];
    }).join('');
  };
  page.srcdoc = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>'+heading+'</title><style>@page{size:A4;margin:17mm}body{font:13pt/1.6 system-ui,sans-serif;color:#171f1a}h1{font-size:23pt}h2{font-size:16pt}p{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}section{margin-bottom:20px}h2{break-after:avoid}img{display:block;max-width:100%;max-height:240px;margin:8px 0;break-inside:avoid}</style>'+sections(record).map(([title, lines, q],i)=>'<section><h'+(i?2:1)+'>'+escape(title)+'</h'+(i?2:1)+'>'+lines.map(text=>'<p>'+escape(text)+'</p>').join('')+pictures(q)+'</section>').join('')+'</html>';
  document.body.append(page);
}

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

function zip(files) {
  const entries = [], directory = [];
  let offset = 0, directorySize = 0;
  const header = size => new DataView(new ArrayBuffer(size));
  const u16 = (view, index, val) => view.setUint16(index, val, true);
  const u32 = (view, index, val) => view.setUint32(index, val, true);
  for (const [path, text] of files) {
    const name = encoder.encode(path), data = encoder.encode(text), hash = crc32(data);
    const local = header(30), central = header(46);
    u32(local,0,0x04034b50); u16(local,4,20); u32(local,14,hash);
    u32(local,18,data.length); u32(local,22,data.length); u16(local,26,name.length);
    u32(central,0,0x02014b50); u16(central,4,20); u16(central,6,20);
    u32(central,16,hash); u32(central,20,data.length); u32(central,24,data.length);
    u16(central,28,name.length); u32(central,42,offset);
    entries.push(local.buffer, name, data);
    directory.push(central.buffer, name);
    offset += 30 + name.length + data.length;
    directorySize += 46 + name.length;
  }
  const end = header(22);
  u32(end,0,0x06054b50); u16(end,8,files.length); u16(end,10,files.length);
  u32(end,12,directorySize); u32(end,16,offset);
  return new Blob([...entries, ...directory, end.buffer], {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}

export function wordDocument(record) {
  const paragraph = (value, size, bold = false) => '<w:p><w:r><w:rPr><w:sz w:val="'+size+'"/>'+(bold?'<w:b/>':'')+'</w:rPr>'+String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').split(/\r?\n/).map(line=>'<w:t xml:space="preserve">'+escape(line)+'</w:t>').join('<w:br/>')+'</w:r></w:p>';
  const content = sections(record).map(([title, lines], i)=>paragraph(title,i?30:44,true)+lines.map(line=>paragraph(line,24)).join('')).join('');
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zip([
    ['[Content_Types].xml', xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['_rels/.rels', xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/document.xml', xml+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+content+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="960" w:right="960" w:bottom="960" w:left="960"/></w:sectPr></w:body></w:document>']
  ]);
}

export function downloadWord(record) {
  const url = URL.createObjectURL(wordDocument(record));
  const link = document.createElement('a');
  link.href = url;
  link.download = '像素知识对战-错题集.docx';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
