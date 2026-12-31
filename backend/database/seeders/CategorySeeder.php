<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            [
                'name' => 'Bible et études bibliques',
                'slug' => 'bible-etudes-bibliques',
                'description' => 'Bibles, commentaires bibliques et outils pour approfondir les Écritures.',
            ],
            [
                'name' => 'Prière et intercession',
                'slug' => 'priere-intercession',
                'description' => 'Ouvrages consacrés à la prière, à l’intercession et à la communion avec Dieu.',
            ],
            [
                'name' => 'Dévotionnels',
                'slug' => 'devotionnels',
                'description' => 'Lectures quotidiennes et méditations pour nourrir sa foi.',
            ],
            [
                'name' => 'Croissance spirituelle',
                'slug' => 'croissance-spirituelle',
                'description' => 'Livres pour grandir dans la foi et approfondir sa relation avec Dieu.',
            ],
            [
                'name' => 'Théologie et doctrine',
                'slug' => 'theologie-doctrine',
                'description' => 'Ouvrages théologiques et enseignements fondamentaux de la foi chrétienne.',
            ],
            [
                'name' => 'Vie chrétienne et sainteté',
                'slug' => 'vie-chretienne-saintete',
                'description' => 'Ressources sur la sanctification et la mise en pratique de la foi.',
            ],
            [
                'name' => 'Famille et mariage',
                'slug' => 'famille-mariage',
                'description' => 'Livres sur le mariage, la parentalité et les relations familiales.',
            ],
            [
                'name' => 'Leadership et ministère',
                'slug' => 'leadership-ministere',
                'description' => 'Ressources pour les responsables, pasteurs et serviteurs de Dieu.',
            ],
            [
                'name' => 'Évangélisation et mission',
                'slug' => 'evangelisation-mission',
                'description' => 'Ouvrages sur le partage de l’Évangile et l’œuvre missionnaire.',
            ],
            [
                'name' => 'Biographies et témoignages',
                'slug' => 'biographies-temoignages',
                'description' => 'Récits de vie, témoignages et biographies chrétiennes.',
            ],
            [
                'name' => 'Jeunesse et enfants',
                'slug' => 'jeunesse-enfants',
                'description' => 'Lectures et ressources chrétiennes destinées aux jeunes et aux enfants.',
            ],
            [
                'name' => 'Finances et vie professionnelle',
                'slug' => 'finances-vie-professionnelle',
                'description' => 'Enseignements sur la gestion financière, le travail et l’intégrité chrétienne.',
            ],
        ];

        foreach ($categories as $category) {
            Category::updateOrCreate(
                ['slug' => $category['slug']],
                array_merge($category, ['is_active' => true])
            );
        }

        $this->command->info(count($categories) . ' catégories traitées avec succès.');
    }
}