-- spec 021 (v1.17.1) : les groupes créés avant la v1.17.0 reçoivent une couleur. Même règle que la couleur
-- automatique (src/groups/colors.ts) : la couleur citée dans le nom (mot entier, accents et casse ignorés), sinon
-- une couleur de la palette selon la position du groupe. Seuls les groupes sans couleur sont touchés.
WITH n AS (
  SELECT id, position, translate(lower(name), 'àâäéèêëîïôöùûüç', 'aaaeeeeiioouuuc') AS k
  FROM "SeasonGroup"
  WHERE color IS NULL
)
UPDATE "SeasonGroup" g
SET color = CASE
  WHEN n.k ~ '\m(jaunes?)\M' THEN 'jaune'
  WHEN n.k ~ '\m(oranges?)\M' THEN 'orange'
  WHEN n.k ~ '\m(rouges?)\M' THEN 'rouge'
  WHEN n.k ~ '\m(roses?)\M' THEN 'rose'
  WHEN n.k ~ '\m(violets?|violettes?)\M' THEN 'violet'
  WHEN n.k ~ '\m(bleus?|bleues?)\M' THEN 'bleu'
  WHEN n.k ~ '\m(turquoises?)\M' THEN 'turquoise'
  WHEN n.k ~ '\m(verts?|vertes?)\M' THEN 'vert'
  WHEN n.k ~ '\m(marrons?)\M' THEN 'marron'
  WHEN n.k ~ '\m(noirs?|noires?)\M' THEN 'noir'
  WHEN n.k ~ '\m(blancs?|blanches?)\M' THEN 'blanc'
  ELSE (ARRAY['jaune', 'orange', 'rouge', 'rose', 'violet', 'bleu', 'turquoise', 'vert', 'marron', 'noir', 'blanc'])[n.position % 11 + 1]
END
FROM n
WHERE g.id = n.id;
