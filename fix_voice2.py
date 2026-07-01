import json
text = open(r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\meridian\standards.json').read()
# Find the voice entry
v = text.find('"standardMarkdown": "COMPANY VOICE')
print('voice val at char:', v)
# Find the end of the voice value (last } before ])
end = text.rfind('  }', v)
print('end:', end)
# Walk the value char by char looking for unescaped \"
i = v + len('"standardMarkdown": "')
print('walking from char', i, ':', repr(text[i:i+50]))
while i < end:
    if text[i] == '\\' and i+1 < len(text):
        i += 2
        continue
    if text[i] == '"':
        print('found unescaped quote at', i, ':', repr(text[i:i+100]))
        break
    i += 1
print('done')
