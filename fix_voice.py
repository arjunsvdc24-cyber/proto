import json
import re

# Read the file as bytes and find the voice section
raw = open(r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\meridian\standards.json', 'rb').read()
# Find the voice entry's standardMarkdown value
# Pattern: "category": "voice" then "standardMarkdown": "..." then  }
# The voice entry is the last one
# Find the start of the value
voice_obj_start = raw.rfind(b'"category": "voice"')
print('voice obj at', voice_obj_start)
# Find "standardMarkdown" inside voice entry
sm_start = raw.find(b'"standardMarkdown": "', voice_obj_start)
value_start = sm_start + len(b'"standardMarkdown": "')
# Find the closing quote of the value (right before the trailing  })
# The entry is the last one, so the structure is "...value..."  }\\n]
# We need the closing quote. Use rfind from the end.
trailer = b'  }\n]'
trailer_pos = raw.rfind(trailer)
value_end = raw.rfind(b'"', trailer_pos)
print('value from', value_start, 'to', value_end, 'length', value_end - value_start)
value_bytes = raw[value_start:value_end]
# This should be the value as bytes — it might contain \n (0x0A) literal
# Decode as latin-1 to preserve all bytes
value_str = value_bytes.decode('latin-1')
print('value sample:')
print(value_str[:200])
print('...')
print(value_str[-200:])

# Now check: is value_str valid as a JSON string? (i.e. it should have \n as escape, not raw LF)
# Look at the bytes — if there are raw LFs in it, that's the bug
if b'\n' in value_bytes:
    print('CONTAINS RAW LF — needs escape')
else:
    print('no raw LF, value is fine')
