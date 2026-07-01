import json
raw = open(r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\meridian\standards.json', 'rb').read()
out = bytearray()
i = 0
in_string = False
escape_next = False
while i < len(raw):
    c = raw[i:i+1]
    if escape_next:
        out.extend(c)
        escape_next = False
        i += 1
        continue
    if c == b'\\':
        out.extend(c)
        escape_next = True
        i += 1
        continue
    if c == b'"':
        in_string = not in_string
        out.extend(c)
        i += 1
        continue
    if in_string and c == b'\n':
        out.extend(b'\\n')
        i += 1
        continue
    if in_string and c == b'\r':
        out.extend(b'\\r')
        i += 1
        continue
    if in_string and c == b'\t':
        out.extend(b'\\t')
        i += 1
        continue
    out.extend(c)
    i += 1
open(r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\meridian\standards.json', 'wb').write(bytes(out))
data = json.load(open(r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\meridian\standards.json'))
print('OK', len(data), 'standards')
