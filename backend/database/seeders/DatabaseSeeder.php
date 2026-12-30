<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        foreach (explode('|', 'Supun Super Residency|Supun Aerosoft Pvt Ltd|Supun Super Center|Supun Traders|Supun Globle Pvt Ltd|Supun Traders Pvt Ltd|Fuji Indrustrial Pvt Ltd|Aerostar|Camy Smart|New Camy Smart|Rodsons|Keep & Care|Supun Supermart Pvt Ltd|Blumandal') as $name) {
            DB::table('companies')->insertOrIgnore(['name' => $name, 'category' => $name == 'Blumandal' ? 'Stock destination' : 'Unclassified']);
        }
    }
}
