import { GameplayTextPipe } from '../../../../services/language/gameplay-text';
import { Component } from '@angular/core';

@Component({
  imports: [GameplayTextPipe, ],
  selector: 'app-action-bar',
  styleUrl: './action-bar.css',
  templateUrl: './action-bar.html',
})
export class ActionBar {}