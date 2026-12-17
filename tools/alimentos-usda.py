"""Genera datos/alimentos.json desde USDA FoodData Central (SR Legacy, dominio público).

Uso (una sola vez, o al cambiar la lista):
  1. Descarga y descomprime el CSV de SR Legacy:
     https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
  2. python -I tools/alimentos-usda.py <carpeta-del-csv> datos/alimentos.json

Cada alimento lleva su ID de USDA (fdcId) para poder comprobar el origen.
Las porciones salen del propio USDA (gramos por pieza, taza, cucharada…): aquí solo se elige cuál mostrar.
"""
import csv
import json
import sys
from pathlib import Path

# (nombre en español, categoría, descripción exacta en USDA, porciones [(nombre, texto con que empieza el 'modifier' de USDA)])
ALIMENTOS = [
    # --- Cereales, tortillas y tubérculos ---
    ('Tortilla de maíz', 'cereales', 'Tortillas, ready-to-bake or -fry, corn', [('1 tortilla', 'tortilla')]),
    ('Tortilla de harina', 'cereales', 'Tortillas, ready-to-bake or -fry, flour, refrigerated', [('1 tortilla', 'tortilla')]),
    ('Tortilla de harina integral', 'cereales', 'Tortillas, ready-to-bake or -fry, whole wheat', [('1 tortilla', 'tortilla')]),
    ('Masa de maíz (harina para tortillas)', 'cereales', 'Corn flour, masa, enriched, white', [('1 taza', 'cup')]),
    ('Tostada horneada', 'cereales', 'Taco shells, baked', [('1 pieza', 'shell')]),
    ('Totopos', 'cereales', 'Snacks, tortilla chips, plain, white corn, salted', [('1 oz', 'oz')]),
    ('Arroz blanco cocido', 'cereales', 'Rice, white, long-grain, regular, enriched, cooked', [('1 taza', 'cup')]),
    ('Arroz blanco crudo', 'cereales', 'Rice, white, long-grain, regular, raw, enriched', [('1 taza', 'cup')]),
    ('Arroz integral cocido', 'cereales', 'Rice, brown, long-grain, cooked', [('1 taza', 'cup')]),
    ('Avena en hojuelas', 'cereales', 'Cereals, oats, regular and quick, not fortified, dry', [('1 taza', 'cup')]),
    ('Pan blanco de caja', 'cereales', 'Bread, white, commercially prepared (includes soft bread crumbs)', [('1 rebanada', 'slice')]),
    ('Pan integral de caja', 'cereales', 'Bread, whole-wheat, commercially prepared', [('1 rebanada', 'slice')]),
    ('Bolillo', 'cereales', 'Rolls, hard (includes kaiser)', [('1 pieza', 'roll')]),
    ('Pasta cocida', 'cereales', 'Pasta, cooked, enriched, without added salt', [('1 taza', 'cup')]),
    ('Pasta seca', 'cereales', 'Pasta, dry, enriched', []),
    ('Quinoa cocida', 'cereales', 'Quinoa, cooked', [('1 taza', 'cup')]),
    ('Granola', 'cereales', 'Cereals ready-to-eat, granola, homemade', [('1 taza', 'cup')]),
    ('Harina de trigo', 'cereales', 'Wheat flour, white, all-purpose, enriched, bleached', [('1 taza', 'cup')]),
    ('Hot cakes', 'cereales', 'Pancakes, plain, prepared from recipe', [('1 pieza mediana', 'pancake (6')]),
    ('Galletas saladas', 'cereales', 'Crackers, saltines (includes oyster, soda, soup)', [('1 galleta', 'cracker')]),
    ('Palomitas naturales', 'cereales', 'Snacks, popcorn, air-popped', [('1 taza', 'cup')]),
    ('Papa cocida', 'cereales', 'Potatoes, boiled, cooked without skin, flesh, without salt', [('1 papa mediana', 'medium')]),
    ('Papa al horno con cáscara', 'cereales', 'Potatoes, baked, flesh and skin, without salt', [('1 papa mediana', 'potato medium')]),
    ('Camote cocido', 'cereales', 'Sweet potato, cooked, boiled, without skin', [('1 taza', 'cup')]),
    ('Elote cocido', 'cereales', 'Corn, sweet, yellow, cooked, boiled, drained, without salt', [('1 taza', 'cup')]),

    # --- Leguminosas ---
    ('Frijol negro cocido', 'leguminosas', 'Beans, black, mature seeds, cooked, boiled, without salt', [('1 taza', 'cup')]),
    ('Frijol pinto cocido', 'leguminosas', 'Beans, pinto, mature seeds, cooked, boiled, without salt', [('1 taza', 'cup')]),
    ('Frijoles refritos (lata)', 'leguminosas', 'Refried beans, canned, traditional style', [('1 taza', 'cup')]),
    ('Lentejas cocidas', 'leguminosas', 'Lentils, mature seeds, cooked, boiled, without salt', [('1 taza', 'cup')]),
    ('Garbanzos cocidos', 'leguminosas', 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt', [('1 taza', 'cup')]),
    ('Habas cocidas', 'leguminosas', 'Broadbeans (fava beans), mature seeds, cooked, boiled, without salt', [('1 taza', 'cup')]),
    ('Edamames', 'leguminosas', 'Edamame, frozen, prepared', [('1 taza', 'cup')]),
    ('Tofu firme', 'leguminosas', 'Tofu, raw, firm, prepared with calcium sulfate', [('1/2 taza', 'cup')]),
    ('Hummus', 'leguminosas', 'Hummus, commercial', [('1 cucharada', 'tbsp')]),

    # --- Carnes, pescados y huevo ---
    ('Pechuga de pollo cocida', 'proteinas', 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', [('1 taza picada', 'cup, chopped')]),
    ('Pechuga de pollo cruda', 'proteinas', 'Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', []),
    ('Muslo de pollo cocido', 'proteinas', 'Chicken, broilers or fryers, thigh, meat only, cooked, roasted', [('1 muslo', 'thigh')]),
    ('Pollo deshebrado (carne oscura y blanca)', 'proteinas', 'Chicken, broilers or fryers, meat only, cooked, roasted', [('1 taza', 'cup, chopped')]),
    ('Carne molida de res 90/10 cocida', 'proteinas', 'Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned', []),
    ('Carne molida de res 90/10 cruda', 'proteinas', 'Beef, ground, 90% lean meat / 10% fat, raw', []),
    ('Carne molida de res 80/20 cocida', 'proteinas', 'Beef, ground, 80% lean meat / 20% fat, crumbles, cooked, pan-browned', []),
    ('Arrachera de res asada', 'proteinas', 'Beef, flank, steak, separable lean only, trimmed to 0" fat, choice, cooked, broiled', []),
    ('Bistec de res (sirloin) asado', 'proteinas', 'Beef, top sirloin, steak, separable lean only, trimmed to 1/8" fat, choice, cooked, broiled', []),
    ('Lomo de cerdo asado', 'proteinas', 'Pork, fresh, loin, tenderloin, separable lean only, cooked, roasted', []),
    ('Chuleta de cerdo asada', 'proteinas', 'Pork, fresh, loin, center loin (chops), bone-in, separable lean only, cooked, broiled', []),
    ('Jamón de cerdo', 'proteinas', 'Ham, sliced, regular (approximately 11% fat)', [('1 rebanada', 'slice')]),
    ('Pechuga de pavo rebanada', 'proteinas', 'Turkey breast, sliced, prepackaged', [('1 rebanada', 'slice')]),
    ('Chorizo de cerdo (crudo)', 'proteinas', 'Sausage, pork, chorizo, link or ground, raw', [('1 pieza', 'link')]),
    ('Salchicha de pavo', 'proteinas', 'Frankfurter, turkey', [('1 pieza', 'frankfurter')]),
    ('Tocino frito', 'proteinas', 'Pork, cured, bacon, unprepared', [('1 rebanada', 'slice')]),
    ('Hígado de res', 'proteinas', 'Beef, variety meats and by-products, liver, cooked, pan-fried', []),
    ('Chicharrón de cerdo', 'proteinas', 'Snacks, pork skins, plain', [('1 oz', 'oz')]),
    ('Atún en agua', 'proteinas', 'Fish, tuna, light, canned in water, drained solids', [('1 lata', 'can')]),
    ('Atún en aceite', 'proteinas', 'Fish, tuna, light, canned in oil, drained solids', [('1 lata', 'can')]),
    ('Salmón', 'proteinas', 'Fish, salmon, Atlantic, farmed, cooked, dry heat', [('1 filete', 'fillet')]),
    ('Tilapia', 'proteinas', 'Fish, tilapia, cooked, dry heat', [('1 filete', 'fillet')]),
    ('Camarón cocido', 'proteinas', 'Crustaceans, shrimp, mixed species, cooked, moist heat (may contain additives to retain moisture)', []),
    ('Sardinas en salsa de tomate', 'proteinas', 'Fish, sardine, Pacific, canned in tomato sauce, drained solids with bone', [('1 sardina', 'sardine')]),
    ('Huevo entero', 'proteinas', 'Egg, whole, raw, fresh', [('1 huevo grande', 'large')]),
    ('Huevo cocido', 'proteinas', 'Egg, whole, cooked, hard-boiled', [('1 huevo grande', 'large')]),
    ('Huevo revuelto', 'proteinas', 'Egg, whole, cooked, scrambled', [('1 huevo grande', 'large')]),
    ('Clara de huevo', 'proteinas', 'Egg, white, raw, fresh', [('1 clara grande', 'large')]),
    ('Proteína de suero (whey)', 'proteinas', 'Beverages, Protein powder whey based', [('1/3 taza', 'cup')]),
    ('Proteína aislada de suero', 'proteinas', 'Beverages, Whey protein powder isolate', [('1 scoop', 'scoop')]),

    # --- Lácteos ---
    ('Leche entera', 'lacteos', 'Milk, whole, 3.25% milkfat, with added vitamin D', [('1 taza', 'cup')]),
    ('Leche semidescremada 2%', 'lacteos', 'Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D', [('1 taza', 'cup')]),
    ('Leche light 1%', 'lacteos', 'Milk, lowfat, fluid, 1% milkfat, with added vitamin A and vitamin D', [('1 taza', 'cup')]),
    ('Leche descremada', 'lacteos', 'Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)', [('1 taza', 'cup')]),
    ('Yogur natural entero', 'lacteos', 'Yogurt, plain, whole milk', [('1 taza', 'cup')]),
    ('Yogur griego natural sin grasa', 'lacteos', 'Yogurt, Greek, plain, nonfat', [('1 envase', 'container')]),
    ('Yogur griego natural entero', 'lacteos', 'Yogurt, Greek, plain, whole milk', []),
    ('Queso fresco', 'lacteos', 'Cheese, fresh, queso fresco', [('1/4 taza desmoronado', 'cup')]),
    ('Queso blanco (tipo panela)', 'lacteos', 'Cheese, white, queso blanco', [('1/4 taza desmoronado', 'cup')]),
    ('Queso cotija', 'lacteos', 'Cheese, mexican, queso cotija', [('2 cucharaditas', 'tsp')]),
    ('Queso asadero', 'lacteos', 'Cheese, mexican, queso asadero', [('1 oz', 'oz')]),
    ('Queso chihuahua', 'lacteos', 'Cheese, mexican, queso chihuahua', [('1 oz', 'oz')]),
    ('Queso mozzarella (tipo Oaxaca)', 'lacteos', 'Cheese, mozzarella, whole milk', [('1 oz', 'oz')]),
    ('Queso cheddar', 'lacteos', 'Cheese, cheddar', [('1 rebanada', 'slice')]),
    ('Queso parmesano rallado', 'lacteos', 'Cheese, parmesan, grated', [('1 cucharada', 'tbsp')]),
    ('Queso cottage 2%', 'lacteos', 'Cheese, cottage, lowfat, 2% milkfat', [('1 taza', 'cup')]),
    ('Requesón (ricotta semidescremada)', 'lacteos', 'Cheese, ricotta, part skim milk', [('1/2 taza', 'cup')]),
    ('Queso crema', 'lacteos', 'Cheese, cream', [('1 cucharada', 'tbsp')]),
    ('Crema ácida', 'lacteos', 'Cream, sour, cultured', [('1 cucharada', 'tbsp')]),
    ('Mantequilla', 'lacteos', 'Butter, salted', [('1 cucharada', 'tbsp')]),

    # --- Frutas ---
    ('Plátano', 'frutas', 'Bananas, raw', [('1 plátano mediano', 'medium')]),
    ('Manzana', 'frutas', 'Apples, raw, with skin', [('1 manzana mediana', 'medium')]),
    ('Naranja', 'frutas', 'Oranges, raw, all commercial varieties', [('1 naranja mediana', 'fruit')]),
    ('Jugo de naranja natural', 'frutas', 'Orange juice, raw', [('1 taza', 'cup')]),
    ('Mango', 'frutas', 'Mangos, raw', [('1 taza en trozos', 'cup')]),
    ('Papaya', 'frutas', 'Papayas, raw', [('1 taza en trozos', 'cup')]),
    ('Piña', 'frutas', 'Pineapple, raw, all varieties', [('1 taza en trozos', 'cup')]),
    ('Sandía', 'frutas', 'Watermelon, raw', [('1 taza en trozos', 'cup')]),
    ('Melón', 'frutas', 'Melons, cantaloupe, raw', [('1 taza en trozos', 'cup')]),
    ('Fresas', 'frutas', 'Strawberries, raw', [('1 taza', 'cup')]),
    ('Uvas', 'frutas', 'Grapes, red or green (European type, such as Thompson seedless), raw', [('1 taza', 'cup')]),
    ('Pera', 'frutas', 'Pears, raw', [('1 pera mediana', 'medium')]),
    ('Guayaba', 'frutas', 'Guavas, common, raw', [('1 guayaba', 'fruit')]),
    ('Mandarina', 'frutas', 'Tangerines, (mandarin oranges), raw', [('1 mandarina mediana', 'medium')]),
    ('Arándanos azules', 'frutas', 'Blueberries, raw', [('1 taza', 'cup')]),
    ('Frambuesas', 'frutas', 'Raspberries, raw', [('1 taza', 'cup')]),
    ('Kiwi', 'frutas', 'Kiwifruit, green, raw', [('1 kiwi', 'fruit')]),
    ('Durazno', 'frutas', 'Peaches, yellow, raw', [('1 durazno mediano', 'medium')]),
    ('Ciruela', 'frutas', 'Plums, raw', [('1 ciruela', 'fruit')]),
    ('Limón', 'frutas', 'Limes, raw', [('1 limón', 'fruit')]),
    ('Aguacate', 'frutas', 'Avocados, raw, California', [('1 aguacate', 'fruit')]),
    ('Tuna (fruta del nopal)', 'frutas', 'Prickly pears, raw', [('1 tuna', 'fruit')]),
    ('Mamey', 'frutas', 'Sapote, mamey, raw', [('1 taza', 'cup')]),
    ('Pasas', 'frutas', 'Raisins, dark, seedless', [('1 oz', 'oz')]),
    ('Dátiles medjool', 'frutas', 'Dates, medjool', [('1 dátil', 'date')]),

    # --- Verduras ---
    ('Jitomate', 'verduras', 'Tomatoes, red, ripe, raw, year round average', [('1 jitomate mediano', 'medium')]),
    ('Tomate verde', 'verduras', 'Tomatillos, raw', [('1 tomate mediano', 'medium')]),
    ('Cebolla', 'verduras', 'Onions, raw', [('1 taza picada', 'cup, chopped')]),
    ('Ajo', 'verduras', 'Garlic, raw', [('1 diente', 'clove')]),
    ('Chile jalapeño', 'verduras', 'Peppers, jalapeno, raw', [('1 chile', 'pepper')]),
    ('Chile serrano', 'verduras', 'Peppers, serrano, raw', [('1 chile', 'pepper')]),
    ('Chile poblano / verde', 'verduras', 'Peppers, hot chili, green, raw', [('1 chile', 'pepper')]),
    ('Pimiento morrón rojo', 'verduras', 'Peppers, sweet, red, raw', [('1 pimiento mediano', 'medium')]),
    ('Lechuga romana', 'verduras', 'Lettuce, cos or romaine, raw', [('1 taza picada', 'cup shredded')]),
    ('Espinaca', 'verduras', 'Spinach, raw', [('1 taza', 'cup')]),
    ('Brócoli crudo', 'verduras', 'Broccoli, raw', [('1 taza picada', 'cup chopped')]),
    ('Brócoli cocido', 'verduras', 'Broccoli, cooked, boiled, drained, without salt', [('1 taza', 'cup, chopped')]),
    ('Zanahoria', 'verduras', 'Carrots, raw', [('1 zanahoria mediana', 'medium')]),
    ('Calabacita', 'verduras', 'Squash, summer, zucchini, includes skin, raw', [('1 taza picada', 'cup, chopped')]),
    ('Pepino', 'verduras', 'Cucumber, with peel, raw', [('1 taza en rodajas', 'cup slices')]),
    ('Nopales crudos', 'verduras', 'Nopales, raw', [('1 taza', 'cup')]),
    ('Nopales cocidos', 'verduras', 'Nopales, cooked, without salt', [('1 taza', 'cup')]),
    ('Champiñones', 'verduras', 'Mushrooms, white, raw', [('1 taza', 'cup, pieces')]),
    ('Coliflor', 'verduras', 'Cauliflower, raw', [('1 taza', 'cup chopped')]),
    ('Ejotes', 'verduras', 'Beans, snap, green, raw', [('1 taza', 'cup')]),
    ('Chícharos cocidos', 'verduras', 'Peas, green, frozen, cooked, boiled, drained, without salt', [('1 taza', 'cup')]),
    ('Col / repollo', 'verduras', 'Cabbage, raw', [('1 taza picada', 'cup, chopped')]),
    ('Apio', 'verduras', 'Celery, raw', [('1 tallo', 'stalk, medium')]),
    ('Betabel', 'verduras', 'Beets, raw', [('1 betabel', 'beet')]),
    ('Chayote', 'verduras', 'Chayote, fruit, raw', [('1 chayote', 'chayote')]),
    ('Jícama', 'verduras', 'Yambean (jicama), raw', [('1 taza en tiras', 'cup')]),
    ('Calabaza de castilla', 'verduras', 'Pumpkin, raw', [('1 taza en cubos', 'cup')]),
    ('Espárragos', 'verduras', 'Asparagus, raw', [('1 espárrago', 'spear, medium')]),
    ('Cilantro', 'verduras', 'Coriander (cilantro) leaves, raw', [('1/4 taza', 'cup')]),
    ('Verdolagas', 'verduras', 'Purslane, raw', [('1 taza', 'cup')]),
    ('Rábano', 'verduras', 'Radishes, raw', [('1 rábano', 'medium')]),

    # --- Grasas, oleaginosas y semillas ---
    ('Aceite de oliva', 'grasas', 'Oil, olive, salad or cooking', [('1 cucharada', 'tablespoon')]),
    ('Aceite de canola', 'grasas', 'Oil, canola', [('1 cucharada', 'tbsp')]),
    ('Mayonesa', 'grasas', 'Salad dressing, mayonnaise, regular', [('1 cucharada', 'tbsp')]),
    ('Cacahuates tostados', 'grasas', 'Peanuts, all types, dry-roasted, without salt', [('1 oz', 'oz')]),
    ('Crema de cacahuate', 'grasas', 'Peanut butter, smooth style, without salt', [('1 cucharada', 'tbsp')]),
    ('Almendras', 'grasas', 'Nuts, almonds', [('1 oz', 'oz')]),
    ('Nueces', 'grasas', 'Nuts, walnuts, english', [('1 oz', 'oz')]),
    ('Nuez de la India', 'grasas', 'Nuts, cashew nuts, raw', [('1 oz', 'oz')]),
    ('Pistaches', 'grasas', 'Nuts, pistachio nuts, raw', [('1 oz', 'oz')]),
    ('Semillas de chía', 'grasas', 'Seeds, chia seeds, dried', [('1 oz', 'oz')]),
    ('Linaza', 'grasas', 'Seeds, flaxseed', [('1 cucharada', 'tbsp, whole')]),
    ('Pepitas de calabaza', 'grasas', 'Seeds, pumpkin and squash seed kernels, dried', [('1 oz', 'oz')]),
    ('Semillas de girasol', 'grasas', 'Seeds, sunflower seed kernels, dried', [('1/4 taza', 'cup')]),
    ('Ajonjolí', 'grasas', 'Seeds, sesame seeds, whole, dried', [('1 cucharada', 'tbsp')]),

    # --- Otros ---
    ('Azúcar', 'otros', 'Sugars, granulated', [('1 cucharadita', 'tsp')]),
    ('Miel', 'otros', 'Honey', [('1 cucharada', 'tbsp')]),
    ('Mermelada', 'otros', 'Jams and preserves', [('1 cucharada', 'tbsp')]),
    ('Chocolate amargo 70–85 %', 'otros', 'Chocolate, dark, 70-85% cacao solids', [('1 oz', 'oz')]),
    ('Cocoa sin azúcar', 'otros', 'Cocoa, dry powder, unsweetened', [('1 cucharada', 'tbsp')]),
    ('Catsup', 'otros', 'Catsup', [('1 cucharada', 'tbsp')]),
    ('Salsa picante embotellada', 'otros', 'Sauce, ready-to-serve, pepper or hot', [('1 cucharadita', 'tsp')]),
    ('Café negro', 'bebidas', 'Beverages, coffee, brewed, prepared with tap water', [('1 taza', 'cup')]),
    ('Refresco de cola', 'bebidas', 'Beverages, carbonated, cola, regular', [('1 lata', 'can')]),
    ('Cerveza', 'bebidas', 'Alcoholic beverage, beer, regular, all', [('1 lata', 'can')]),
    ('Bebida de almendra sin azúcar', 'bebidas', 'Beverages, almond milk, unsweetened, shelf stable', [('1 taza', 'cup')]),
    ('Bebida de soya sin azúcar', 'bebidas', 'Soymilk (all flavors), unsweetened, with added calcium, vitamins A and D', [('1 taza', 'cup')]),
    ('Agua de coco', 'bebidas', 'Nuts, coconut water (liquid from coconuts)', [('1 taza', 'cup')]),
]

SUFIJO = " (Includes foods for USDA's Food Distribution Program)"
NUTRIENTES = {'1008': 'kcal', '1003': 'p', '1005': 'c', '1004': 'g'}


def cantidad(etiqueta):
    n = etiqueta.split(' ')[0]
    if '/' in n:
        a, b = n.split('/')
        return int(a) / int(b)
    return float(n)


def leer(carpeta, nombre):
    with open(Path(carpeta) / nombre, newline='', encoding='utf-8') as f:
        yield from csv.DictReader(f)


def main(carpeta, salida):
    por_desc = {}
    for r in leer(carpeta, 'food.csv'):
        por_desc.setdefault(r['description'].replace(SUFIJO, ''), r['fdc_id'])
    faltan = [a[2] for a in ALIMENTOS if a[2] not in por_desc]
    if faltan:
        sys.exit('No están en USDA (revisa la descripción):\n  ' + '\n  '.join(faltan))
    ids = {por_desc[a[2]] for a in ALIMENTOS}
    valores = {}
    for r in leer(carpeta, 'food_nutrient.csv'):
        if r['fdc_id'] in ids and r['nutrient_id'] in NUTRIENTES:
            valores.setdefault(r['fdc_id'], {})[NUTRIENTES[r['nutrient_id']]] = round(float(r['amount']), 1)
    porciones = {}
    for r in leer(carpeta, 'food_portion.csv'):
        if r['fdc_id'] in ids:
            porciones.setdefault(r['fdc_id'], []).append(r)

    salida_alimentos, problemas = [], []
    for nombre, cat, desc, pors in ALIMENTOS:
        fdc = por_desc[desc]
        v = valores.get(fdc, {})
        if set(v) != set(NUTRIENTES.values()):
            problemas.append(f'{nombre}: faltan nutrientes {set(NUTRIENTES.values()) - set(v)}')
            continue
        lista = []
        for etiqueta, inicio in pors:
            todas = porciones.get(fdc, [])
            cand = [p for p in todas if p['modifier'].lower() == inicio.lower()] \
                or [p for p in todas if p['modifier'].lower().startswith(inicio.lower())]
            if not cand:
                disponibles = [f"{p['amount']} {p['modifier']} = {p['gram_weight']} g" for p in porciones.get(fdc, [])]
                problemas.append(f'{nombre}: sin porción "{inicio}". Hay: {disponibles}')
                continue
            p = cand[0]
            # Gramos de UNA unidad de USDA × la cantidad con que empieza la etiqueta ('1/2 taza' → 0.5).
            gramos = float(p['gram_weight']) / float(p['amount'] or 1) * cantidad(etiqueta)
            lista.append({'n': etiqueta, 'g': round(gramos, 1)})
        a = {'id': 'u' + fdc, 'n': nombre, 'cat': cat, 'fdc': int(fdc), 'por100g': {k: v[k] for k in ('kcal', 'p', 'c', 'g')}}
        if lista:
            a['porciones'] = lista
        salida_alimentos.append(a)
    if problemas:
        sys.exit('Revisa:\n  ' + '\n  '.join(problemas))

    datos = {
        'fuente': 'USDA FoodData Central, SR Legacy (abril 2018). Dominio público. https://fdc.nal.usda.gov/',
        'nota': 'Valores por 100 g de la parte comestible. "fdc" es el ID del alimento en FoodData Central.',
        'categorias': {'cereales': 'Cereales y tubérculos', 'leguminosas': 'Leguminosas', 'proteinas': 'Carnes, pescados y huevo',
                       'lacteos': 'Lácteos', 'frutas': 'Frutas', 'verduras': 'Verduras', 'grasas': 'Grasas y semillas',
                       'otros': 'Otros', 'bebidas': 'Bebidas'},
        'alimentos': salida_alimentos,
    }
    Path(salida).write_text(json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{len(salida_alimentos)} alimentos -> {salida}')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
