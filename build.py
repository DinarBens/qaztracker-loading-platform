import pathlib
s=pathlib.Path('src')
h=(s/'index.html').read_text()
for k,f in [('CSS','styles.css'),('DATA','data.js'),('CHARTS','charts.js'),('SCENE','scene.js'),('APP','app.js')]:
    h=h.replace('/*'+k+'*/',(s/f).read_text())
pathlib.Path('index.html').write_text(h)
print(len(h))
