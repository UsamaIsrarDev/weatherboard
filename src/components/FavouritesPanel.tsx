import { useRef, useState } from "react";
import type { SelectedCity } from "./CitySearch";
import { MAX_FAVOURITES } from "../hooks/useFavourites";
import type { Favourite } from "../hooks/useFavourites";
import "./FavouritesPanel.css";

export interface FavouritesPanelProps {
  favourites: Favourite[];
  onSelect: (city: SelectedCity) => void;
  onRemove: (id: string) => void;
  persistent: boolean;
}

export function FavouritesPanel({
  favourites,
  onSelect,
  onRemove,
  persistent,
}: FavouritesPanelProps) {
  const [pendingDelete, setPendingDelete] = useState<Favourite | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);

  function handleOpenConfirm(fav: Favourite, buttonEl: HTMLButtonElement) {
    triggerBtnRef.current = buttonEl;
    setPendingDelete(fav);
    dialogRef.current?.showModal();
  }

  function handleCancel() {
    dialogRef.current?.close();
  }

  function handleConfirmRemove() {
    if (pendingDelete) {
      onRemove(pendingDelete.id);
    }
    dialogRef.current?.close();
  }

  function handleDialogClose() {
    setPendingDelete(null);
    if (triggerBtnRef.current && document.body.contains(triggerBtnRef.current)) {
      triggerBtnRef.current.focus();
    }
    triggerBtnRef.current = null;
  }

  function handleBackdropClick(e: React.MouseEvent<HTMLDialogElement>) {
    if (e.target === dialogRef.current) {
      dialogRef.current.close();
    }
  }

  return (
    <section className="fav-panel card" aria-label="Favourite cities">
      <div className="fav-panel__header">
        <h2 className="fav-panel__title">Favourites</h2>
        <span
          className="fav-panel__counter badge"
          aria-label={`${favourites.length} of ${MAX_FAVOURITES} saved cities`}
        >
          {favourites.length}/{MAX_FAVOURITES}
        </span>
      </div>

      {!persistent && (
        <p className="fav-panel__warning" role="note">
          Saving is unavailable in this browser, so your favourites will be lost
          when you close this tab.
        </p>
      )}

      {favourites.length === 0 ? (
        <p className="fav-panel__empty">
          No favourites yet. Search for a city and tap the star to save it.
        </p>
      ) : (
        <ul className="fav-panel__list">
          {favourites.map((fav) => (
            <li key={fav.id} className="fav-chip">
              <button
                type="button"
                className="fav-chip__select"
                onClick={() =>
                  onSelect({
                    name: fav.name,
                    country: fav.country,
                    countryCode: fav.countryCode,
                    lat: fav.lat,
                    lon: fav.lon,
                  })
                }
                title={`View weather for ${fav.name}`}
              >
                <span className="fav-chip__name">{fav.name}</span>
                <span className="fav-chip__country">
                  {fav.countryCode || fav.country}
                </span>
              </button>
              <button
                type="button"
                className="fav-chip__remove"
                aria-label={`Remove ${fav.name} from favourites`}
                onClick={(e) => handleOpenConfirm(fav, e.currentTarget)}
                title={`Remove ${fav.name}`}
              >
                <span aria-hidden="true" className="fav-chip__remove-icon">
                  &times;
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Confirmation Dialog */}
      <dialog
        ref={dialogRef}
        className="fav-dialog"
        aria-labelledby="fav-dialog-title"
        onClose={handleDialogClose}
        onClick={handleBackdropClick}
      >
        {pendingDelete && (
          <div className="fav-dialog__content">
            <h3 id="fav-dialog-title" className="fav-dialog__message">
              Remove {pendingDelete.name} from favourites?
            </h3>
            <div className="fav-dialog__actions">
              <button
                type="button"
                className="btn btn-ghost fav-dialog__btn"
                onClick={handleCancel}
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn fav-dialog__btn fav-dialog__btn--remove"
                onClick={handleConfirmRemove}
              >
                Remove
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
