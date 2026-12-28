-- Hogarín · orden de las habitaciones.
-- Las versiones hasta la 0.6.0 ponían a las habitaciones añadidas a mano un orden con
-- la hora en milisegundos, que no cabe en un integer: la subida fallaba con
-- «value … is out of range for type integer». Se amplía a bigint.
alter table public.rooms alter column sort_order type bigint;
