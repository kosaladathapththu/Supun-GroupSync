import openpyxl as x,sys
for f in sys.argv[1:]:
 w=x.load_workbook(f); v=x.load_workbook(f,data_only=True)
 for s in w:
  cells=[c for row in s for c in row if c.value!=None]
  print(s.title,s.dimensions,'filled',len(cells),'formulas',sum(c.data_type=='f' for c in cells),'errors',sum(v[s.title][c.coordinate].data_type=='e' for c in cells))
  if s.title in ('GROUP REV','2026'):
   for row in s:
    if row[0].row>22:print(' '.join(c.coordinate+'='+str(c.value)[:42] for c in row[:5] if c.value!=None))
