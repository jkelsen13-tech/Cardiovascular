"""Extract the four airway support meshes, retaining the original atlas topology.

Run from the repository with Python 3. The static asset uses the same coordinates
and the same lung-based transform as breathing-data.js. No network access.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import struct

ASSETS = Path(__file__).resolve().parents[2] / 'respiratory-study' / 'assets'
OUTPUT = ASSETS / 'airway-support.js'
PARTS = {
    'VH_F_tracheal_cartilage': 'rings',
    'VH_F_cricoid_cartilage': 'cricoid',
    'VH_F_thyroid_cartilage': 'thyroid',
    'VH_F_epiglotic_cartilage': 'epiglottis',
}
SOURCE = 'a6a81718f4d0974bcbab47c6dc38efc941ad5c7f5f256bf7ff112c710a7fd932'


def unpack(mesh, data, index):
    a = mesh['accessors'][index]
    view = mesh['bufferViews'][a['bufferView']]
    assert 'sparse' not in a and view['buffer'] == 0
    width = {'SCALAR': 1, 'VEC3': 3}[a['type']]
    code = {5123:'H', 5125:'I', 5126:'f'}[a['componentType']]
    row = struct.Struct('<' + code * width)
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride', row.size)
    return [v for i in range(a['count']) for v in row.unpack_from(data, start + i * stride)]


def encode(values, format_char):
    blob = struct.pack('<' + str(len(values)) + format_char, *values)
    return base64.b64encode(blob).decode('ascii')


def derive():
    model = (ASSETS / 'model-data.js').read_text()
    glb = base64.b64decode(re.search(r'="([A-Za-z0-9+/=]+)"', model)[1])
    assert glb[:4] == b'glTF' and hashlib.sha256(glb).hexdigest() == SOURCE
    length = struct.unpack_from('<I', glb, 12)[0]
    g = json.loads(glb[20:20+length])
    data = glb[28+length:]
    assert all(not any(k in node for k in ('matrix', 'translation', 'rotation', 'scale')) for node in g['nodes'])
    info = json.loads((ASSETS / 'breathing-provenance.json').read_text())
    assert info['sourceSha256'] == SOURCE
    center = info['sharedTransform']['sourceCenter']
    scale = info['sharedTransform']['scale']
    result = []
    for mesh in g['meshes']:
        name = mesh['name']
        if name not in PARTS:
            continue
        positions, indices = [], []
        for part in mesh['primitives']:
            assert part.get('mode', 4) == 4
            offset = len(positions) // 3
            vertices = unpack(g, data, part['attributes']['POSITION'])
            positions.extend((v-center[i % 3])*scale for i, v in enumerate(vertices))
            indices.extend(i + offset for i in unpack(g, data, part['indices']))
        size = len(positions) // 3
        assert len(indices) % 3 == 0 and 0 <= min(indices) <= max(indices) < size < 65536
        bounds = [[round(fn(positions[i::3]), 6) for i in range(3)] for fn in (min, max)]
        result.append(dict(id=PARTS[name], name=name, bounds=bounds, vertices=size, triangles=len(indices)//3,
                           positions=encode(positions, 'f'), indices=encode(indices, 'H')))
        print(name, size, len(indices)//3, bounds)
    assert sorted(p['id'] for p in result) == sorted(PARTS.values())
    header = '/* HuBMAP Human Reference Atlas v1.2. CC BY 4.0. See ATTRIBUTION.md. */\n'
    payload = dict(sourceSha256=SOURCE, parts=result)
    return (header + 'window.RespiratoryAirwaySupport=' + json.dumps(payload, separators=(',', ':')) + ';\n').encode()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify the committed derivative without writing it')
    args = parser.parse_args()
    body = derive()
    if args.check:
        if OUTPUT.read_bytes() != body:
            raise SystemExit('Airway support geometry differs from the pinned source')
    else:
        OUTPUT.write_bytes(body)
    print(len(body), 'bytes', hashlib.sha256(body).hexdigest())
