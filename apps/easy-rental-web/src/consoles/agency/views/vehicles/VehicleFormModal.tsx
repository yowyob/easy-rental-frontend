/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React from 'react';
import { VehicleFormModal as SharedVehicleFormModal } from '../../../organisation/views/vehicles/VehicleFormModal';

/**
 * Console agence : même formulaire que la console organisation, sans choix d'agence
 * (la vue impose `userData.agencyId`). Une seule implémentation à maintenir.
 */
export const VehicleFormModal = ({ backendError, ...props }: any) => (
  <SharedVehicleFormModal {...props} agencies={undefined} formError={backendError} />
);
